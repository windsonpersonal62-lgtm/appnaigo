import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { LineChart } from '@/components/charts/LineChart'
import type { PhysicalAssessment } from '@/types/domain'
import { METRICS, seriesFor, type MetricKey } from '../domain/bodySeries'

/** Evolução corporal: escolhe a medida e vê a curva entre as avaliações, com a variação total. */
export function BodyEvolution({ assessments }: { assessments: PhysicalAssessment[] }) {
  const available = useMemo(() => METRICS.filter((m) => seriesFor(assessments, m.key).length >= 1), [assessments])
  const [selected, setSelected] = useState<MetricKey | null>(null)
  const metric = available.find((m) => m.key === selected) ?? available[0]
  if (!metric) return null

  const points = seriesFor(assessments, metric.key)
  const first = points[0]?.value
  const last = points[points.length - 1]?.value
  const delta = points.length > 1 ? last - first : null
  const good = delta === null || delta === 0 ? null : metric.lowerIsBetter ? delta < 0 : delta > 0

  return (
    <Card tone="surface" className="rounded-xl p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Evolução</h2>
        {delta !== null && (
          <span className={`text-sm font-semibold ${good ? 'text-success' : 'text-warning'}`}>
            {delta > 0 ? '+' : ''}
            {delta.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {metric.unit} desde a 1ª
          </span>
        )}
      </div>
      <div role="tablist" aria-label="Medida" className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {available.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={m.key === metric.key}
            onClick={() => setSelected(m.key)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              m.key === metric.key ? 'bg-action-primary text-action-primary-foreground' : 'bg-surface-high text-text-secondary'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {points.length === 1 ? (
        <p className="py-6 text-center text-sm text-text-secondary">
          Só uma avaliação até agora ({points[0].value.toLocaleString('pt-BR')} {metric.unit}). A curva aparece a partir da segunda.
        </p>
      ) : (
        <LineChart points={points} label={metric.label} unit={metric.unit} />
      )}
    </Card>
  )
}
