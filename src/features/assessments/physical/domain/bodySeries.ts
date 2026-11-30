import type { ChartPoint } from '@/components/charts/LineChart'
import type { PhysicalAssessment } from '@/types/domain'

export type MetricKey =
  | 'weightKg' | 'bodyFatPercent' | 'muscleMassKg'
  | 'waistCm' | 'hipCm' | 'chestCm' | 'rightArmCm' | 'rightThighCm'

export const METRICS: { key: MetricKey; label: string; unit: string; group: 'biometrics' | 'anthropometry'; lowerIsBetter?: boolean }[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg', group: 'biometrics' },
  { key: 'bodyFatPercent', label: 'Gordura', unit: '%', group: 'biometrics', lowerIsBetter: true },
  { key: 'muscleMassKg', label: 'Massa muscular', unit: 'kg', group: 'biometrics' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm', group: 'anthropometry', lowerIsBetter: true },
  { key: 'hipCm', label: 'Quadril', unit: 'cm', group: 'anthropometry' },
  { key: 'chestCm', label: 'Peitoral', unit: 'cm', group: 'anthropometry' },
  { key: 'rightArmCm', label: 'Braço', unit: 'cm', group: 'anthropometry' },
  { key: 'rightThighCm', label: 'Coxa', unit: 'cm', group: 'anthropometry' },
]

/** Série de uma medida ao longo das avaliações concluídas (pula avaliação sem aquele número). */
export function seriesFor(assessments: PhysicalAssessment[], key: MetricKey): ChartPoint[] {
  const metric = METRICS.find((m) => m.key === key)!
  return assessments
    .filter((a) => a.status === 'completed')
    .map((a) => ({ date: a.updatedAt, value: (a[metric.group] as unknown as Record<string, number | null>)[key] }))
    .filter((p): p is ChartPoint => typeof p.value === 'number' && Number.isFinite(p.value))
    // Da mais antiga para a mais recente: a variação é "última − primeira". O repositório devolve
    // a lista da mais nova para a mais antiga — sem ordenar, a variação saía com o sinal trocado.
    .sort((a, b) => a.date.localeCompare(b.date))
}

