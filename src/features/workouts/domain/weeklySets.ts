import type { WorkoutPlan } from './workout.types'
import type { SetLog, WorkoutLog } from './workoutLog.types'

/** Agrupamentos musculares que o personal conta no volume semanal. Ordem = ordem na tela. */
export const MUSCLE_GROUPS = [
  'Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraços',
  'Abdômen', 'Quadríceps', 'Posteriores', 'Glúteos', 'Panturrilhas',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

/** Músculo-alvo do catálogo (já em pt-BR) → agrupamento. Fora daqui (cardio, pescoço…) não conta. */
const TARGET_TO_GROUP: Record<string, MuscleGroup> = {
  Peitoral: 'Peito', 'Peitoral superior': 'Peito', 'Serrátil anterior': 'Peito',
  Dorsais: 'Costas', 'Grande dorsal': 'Costas', 'Dorsal superior': 'Costas', Trapézio: 'Costas',
  Romboides: 'Costas', Lombar: 'Costas', Coluna: 'Costas',
  Deltoides: 'Ombros', 'Deltoide posterior': 'Ombros', Ombros: 'Ombros', 'Manguito rotador': 'Ombros',
  Bíceps: 'Bíceps', Braquial: 'Bíceps',
  Tríceps: 'Tríceps',
  Antebraços: 'Antebraços',
  Abdômen: 'Abdômen', Core: 'Abdômen', Oblíquos: 'Abdômen', 'Abdômen inferior': 'Abdômen',
  Quadríceps: 'Quadríceps', Adutores: 'Quadríceps', 'Face interna da coxa': 'Quadríceps',
  'Posteriores de coxa': 'Posteriores',
  Glúteos: 'Glúteos', Abdutores: 'Glúteos',
  Panturrilhas: 'Panturrilhas', Sóleo: 'Panturrilhas',
}

export function groupOfTarget(target: string): MuscleGroup | null {
  return TARGET_TO_GROUP[target] ?? null
}

export interface GroupWeek {
  group: MuscleGroup
  /** Séries feitas na semana. */
  done: number
  /** Séries da ficha para uma semana (todas as divisões, uma vez cada). 0 = sem ficha/sem meta. */
  planned: number
  /** Exercícios diferentes que tiveram pelo menos uma série feita. */
  exercises: number
}

export function mondayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/**
 * Séries da semana por agrupamento: feitas (do log) e previstas (da ficha publicada).
 * Só conta série marcada como feita, de sessão que começou dentro da semana `weekStart`..+7d.
 * `targetOf` resolve exercício → músculo-alvo (catálogo); exercício sem alvo conhecido é ignorado.
 */
export function weeklySetsByGroup(input: {
  /** Sessões, usadas só como reserva quando a série não tem data própria. */
  logs?: WorkoutLog[]
  sets: SetLog[]
  plan: WorkoutPlan | null | undefined
  weekStart: Date
  targetOf: (exerciseId: string) => string | undefined
}): GroupWeek[] {
  const { logs = [], sets, plan, weekStart, targetOf } = input
  const end = new Date(weekStart)
  end.setDate(end.getDate() + 7)
  const within = (iso: string) => new Date(iso) >= weekStart && new Date(iso) < end
  const logStart = new Map(logs.map((l) => [l.id, l.startedAt]))
  // Vale o dia em que a série foi marcada: uma sessão deixada aberta de uma semana para outra não
  // pode jogar as séries de hoje na semana errada.
  const dateOf = (set: SetLog) => set.completedAt ?? logStart.get(set.workoutLogId) ?? null

  const acc = new Map<MuscleGroup, { done: number; planned: number; exercises: Set<string> }>()
  const slot = (g: MuscleGroup) => {
    if (!acc.has(g)) acc.set(g, { done: 0, planned: 0, exercises: new Set() })
    return acc.get(g)!
  }

  for (const set of sets) {
    const when = dateOf(set)
    if (!set.done || !when || !within(when)) continue
    const g = groupOfTarget(targetOf(set.exerciseId) ?? '')
    if (!g) continue
    const s = slot(g)
    s.done += 1
    s.exercises.add(set.exerciseId)
  }
  for (const division of plan?.divisions ?? []) {
    for (const entry of division.entries) {
      const g = groupOfTarget(targetOf(entry.exerciseId) ?? '')
      if (g) slot(g).planned += entry.sets
    }
  }

  return MUSCLE_GROUPS.filter((g) => acc.has(g)).map((group) => {
    const s = acc.get(group)!
    return { group, done: s.done, planned: s.planned, exercises: s.exercises.size }
  })
}
