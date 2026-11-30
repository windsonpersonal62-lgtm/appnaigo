import type { SetLog } from './workoutLog.types'

export interface RepRange {
  min: number
  max: number
}

/** "8-12", "8 a 12", "10", "até a falha" → faixa. Sem número → null. */
export function parseRepRange(reps: string | undefined | null): RepRange | null {
  const nums = (reps ?? '').match(/\d+/g)?.map(Number) ?? []
  if (nums.length === 0) return null
  return { min: Math.min(...nums), max: Math.max(...nums) }
}

export type SuggestionKind = 'increase' | 'keep' | 'decrease' | 'deload' | 'first'

export interface LoadSuggestion {
  kind: SuggestionKind
  /** Carga sugerida para hoje (kg); `null` quando não há base (1ª vez / peso do corpo). */
  weightKg: number | null
  /** Frase curta para o aluno. */
  message: string
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step
const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/**
 * Incremento por equipamento: halteres sobem de 1 em 1 kg por lado (2 kg no par); barra e
 * máquina de 2,5; membros inferiores aguentam saltos maiores (5 kg na barra/máquina).
 */
export function loadIncrement(equipment: string, bodyPart: string): number {
  const e = equipment.toLowerCase()
  const lower = /coxa|panturrilha|glúteo/i.test(bodyPart)
  if (/halter|kettlebell/.test(e)) return 2
  if (/peso corporal|elástico|bola|rolo/.test(e)) return 0
  return lower ? 5 : 2.5
}

/**
 * Progressão dupla (o método mais usado em academia): dentro da faixa de repetições, primeiro sobe
 * repetição; quando TODAS as séries chegam no topo da faixa, sobe a carga e volta para o piso.
 *
 * - Todas as séries feitas com reps ≥ topo → **subir** a carga.
 * - Alguma série abaixo do piso → **manter** (ou baixar, se ficou muito abaixo).
 * - No meio da faixa → **manter** e buscar +1 repetição.
 * Semana de deload/intensidade diferente: aplica o fator da semana sobre a carga de referência.
 */
export function suggestLoad(input: {
  lastSessionSets: SetLog[]
  prescribedReps: string
  equipment: string
  bodyPart: string
  /** Fator da semana da periodização (1 = normal). */
  intensity?: number
  isDeload?: boolean
}): LoadSuggestion {
  const range = parseRepRange(input.prescribedReps)
  const done = input.lastSessionSets.filter((s) => s.done && s.reps !== null)
  const weights = done.map((s) => s.weightKg).filter((w): w is number => w !== null && w > 0)
  if (done.length === 0) return { kind: 'first', weightKg: null, message: 'Primeira vez: escolha uma carga que deixe 2 repetições “na reserva”.' }
  if (weights.length === 0 || !range) return { kind: 'keep', weightKg: null, message: 'Mantenha a execução e busque +1 repetição.' }

  const top = Math.max(...weights)
  const step = Math.max(0.5, loadIncrement(input.equipment, input.bodyPart) || 0.5)
  const intensity = input.intensity ?? 1

  if (input.isDeload) {
    const w = roundTo(top * (input.intensity ?? 0.7), 0.5)
    return { kind: 'deload', weightKg: w, message: `Semana de recuperação: ${fmt(w)} kg, sem ir à falha.` }
  }

  const repsAtTop = done.filter((s) => s.weightKg === top).map((s) => s.reps as number)
  const allHitTop = repsAtTop.length > 0 && repsAtTop.every((r) => r >= range.max)
  const anyBelowMin = repsAtTop.some((r) => r < range.min)
  const farBelow = repsAtTop.some((r) => r < range.min - 2)

  let kind: SuggestionKind = 'keep'
  let base = top
  if (allHitTop && loadIncrement(input.equipment, input.bodyPart) > 0) {
    kind = 'increase'
    base = top + step
  } else if (farBelow) {
    kind = 'decrease'
    base = top - step
  }
  const w = Math.max(0, roundTo(base * intensity, 0.5))
  const lastReps = repsAtTop.join('/')
  const message =
    kind === 'increase'
      ? `Você fez ${lastReps} reps com ${fmt(top)} kg — suba para ${fmt(w)} kg.`
      : kind === 'decrease'
        ? `Ficou abaixo de ${range.min} reps com ${fmt(top)} kg — baixe para ${fmt(w)} kg e capriche na execução.`
        : anyBelowMin
          ? `Mantenha ${fmt(w)} kg e tente chegar a ${range.min} reps em todas as séries.`
          : `Mantenha ${fmt(w)} kg e tente +1 repetição (alvo: ${range.max}).`
  return { kind, weightKg: w, message }
}
