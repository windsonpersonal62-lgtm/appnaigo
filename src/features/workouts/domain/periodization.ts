/**
 * Periodização da ficha (mesociclo). O personal escolhe um modelo e a data de início; a cada
 * semana o app mostra ao aluno a fase, a faixa de repetições e ajusta a carga sugerida.
 */
export interface PeriodizationWeek {
  label: string
  /** Faixa de repetições da semana ("8-10"). */
  reps: string
  /** Carga relativa à referência (1 = carga de trabalho; 0,7 = deload). */
  intensity: number
}

export interface Periodization {
  /** Segunda-feira de início, YYYY-MM-DD. */
  startDate: string
  template: PeriodizationTemplateId
  weeks: PeriodizationWeek[]
}

export type PeriodizationTemplateId = 'linear4' | 'linear8' | 'undulating4'

export const PERIODIZATION_TEMPLATES: Record<PeriodizationTemplateId, { name: string; description: string; weeks: PeriodizationWeek[] }> = {
  linear4: {
    name: 'Linear — 4 semanas',
    description: 'Adaptação, 2 semanas de hipertrofia subindo a carga e 1 de recuperação (deload).',
    weeks: [
      { label: 'Adaptação', reps: '12-15', intensity: 0.9 },
      { label: 'Hipertrofia', reps: '10-12', intensity: 1 },
      { label: 'Hipertrofia +', reps: '8-10', intensity: 1.05 },
      { label: 'Deload', reps: '12', intensity: 0.7 },
    ],
  },
  linear8: {
    name: 'Linear — 8 semanas',
    description: 'Adaptação → hipertrofia → força, terminando com deload.',
    weeks: [
      { label: 'Adaptação', reps: '12-15', intensity: 0.85 },
      { label: 'Adaptação', reps: '12-15', intensity: 0.9 },
      { label: 'Hipertrofia', reps: '10-12', intensity: 1 },
      { label: 'Hipertrofia', reps: '8-12', intensity: 1.03 },
      { label: 'Hipertrofia', reps: '8-10', intensity: 1.05 },
      { label: 'Força', reps: '6-8', intensity: 1.1 },
      { label: 'Força', reps: '4-6', intensity: 1.15 },
      { label: 'Deload', reps: '12', intensity: 0.7 },
    ],
  },
  undulating4: {
    name: 'Ondulada — 4 semanas',
    description: 'Alterna força, hipertrofia e resistência; a 4ª semana é deload.',
    weeks: [
      { label: 'Força', reps: '5-6', intensity: 1.1 },
      { label: 'Hipertrofia', reps: '8-12', intensity: 1 },
      { label: 'Resistência', reps: '15-20', intensity: 0.8 },
      { label: 'Deload', reps: '12', intensity: 0.7 },
    ],
  },
}

export function createPeriodization(template: PeriodizationTemplateId, startDate: string): Periodization {
  return { template, startDate, weeks: PERIODIZATION_TEMPLATES[template].weeks.map((w) => ({ ...w })) }
}

export interface CurrentPhase {
  /** 1-based. */
  weekNumber: number
  totalWeeks: number
  week: PeriodizationWeek
  isDeload: boolean
}

/** Semana atual do mesociclo; `null` antes do início ou depois do fim (hora de reavaliar). */
export function currentPhase(p: Periodization | null | undefined, today: Date = new Date()): CurrentPhase | null {
  if (!p || p.weeks.length === 0) return null
  const [y, m, d] = p.startDate.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const index = Math.floor((t.getTime() - start.getTime()) / (7 * 864e5))
  if (index < 0 || index >= p.weeks.length) return null
  const week = p.weeks[index]
  return { weekNumber: index + 1, totalWeeks: p.weeks.length, week, isDeload: /deload/i.test(week.label) }
}

/** Ciclo já terminou? (Para avisar o personal: hora de reavaliar e montar o próximo.) */
export function isCycleFinished(p: Periodization | null | undefined, today: Date = new Date()): boolean {
  if (!p) return false
  const [y, m, d] = p.startDate.split('-').map(Number)
  const end = new Date(y, m - 1, d + 7 * p.weeks.length)
  return today >= end
}

export function normalizePeriodization(value: unknown): Periodization | null {
  const v = value as Partial<Periodization> | null
  if (!v || typeof v !== 'object' || typeof v.startDate !== 'string' || !Array.isArray(v.weeks)) return null
  return { startDate: v.startDate, template: (v.template ?? 'linear4') as PeriodizationTemplateId, weeks: v.weeks as PeriodizationWeek[] }
}
