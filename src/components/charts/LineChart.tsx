import { useId } from 'react'

export interface ChartPoint {
  /** Data ISO do ponto. */
  date: string
  value: number
}

interface LineChartProps {
  points: ChartPoint[]
  /** Nome da série para leitor de tela e tabela ("Peso"). */
  label: string
  unit: string
  height?: number
  /** Casas decimais nos rótulos. */
  decimals?: number
}

const fmt = (v: number, d: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')

/**
 * Gráfico de linha em SVG puro (sem biblioteca: ~2 KB contra ~100 KB de uma lib de gráficos).
 * Acessível: o SVG é decorativo e os mesmos números vão numa tabela só para leitor de tela.
 */
export function LineChart({ points, label, unit, height = 160, decimals = 1 }: LineChartProps) {
  const gradientId = useId()
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  if (sorted.length === 0) return null

  const W = 320
  const H = height
  const pad = { top: 18, right: 14, bottom: 24, left: 14 }
  const values = sorted.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || Math.max(1, Math.abs(max) * 0.1)
  const lo = min - span * 0.2
  const hi = max + span * 0.2
  const x = (i: number) => (sorted.length === 1 ? W / 2 : pad.left + (i * (W - pad.left - pad.right)) / (sorted.length - 1))
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo)) * (H - pad.top - pad.bottom)
  const line = sorted.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(sorted.length - 1).toFixed(1)},${H - pad.bottom} L${x(0).toFixed(1)},${H - pad.bottom} Z`
  const labelIdx = new Set([0, sorted.length - 1, Math.floor((sorted.length - 1) / 2)])
  // Rótulo da ponta encosta para dentro, senão "27 de nov" é cortado na borda do gráfico.
  const anchor = (i: number) => (sorted.length === 1 ? 'middle' : i === 0 ? 'start' : i === sorted.length - 1 ? 'end' : 'middle')

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-action-primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-action-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={pad.left} x2={W - pad.right} y1={pad.top + f * (H - pad.top - pad.bottom)} y2={pad.top + f * (H - pad.top - pad.bottom)} stroke="var(--color-border)" strokeDasharray="2 4" strokeWidth="1" />
        ))}
        {sorted.length > 1 && <path d={area} fill={`url(#${gradientId})`} />}
        {sorted.length > 1 && <path d={line} fill="none" stroke="var(--color-action-primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
        {sorted.map((p, i) => (
          <g key={p.date + i}>
            <circle cx={x(i)} cy={y(p.value)} r={i === sorted.length - 1 ? 4.5 : 3} fill={i === sorted.length - 1 ? 'var(--color-action-primary)' : 'var(--color-background)'} stroke="var(--color-action-primary)" strokeWidth="2" />
            {labelIdx.has(i) && (
              <>
                <text x={x(i)} y={y(p.value) - 9} textAnchor={anchor(i)} fontSize="10.5" fontWeight="600" fill="var(--color-text-primary)">
                  {fmt(p.value, decimals)}
                </text>
                <text x={x(i)} y={H - 6} textAnchor={anchor(i)} fontSize="9.5" fill="var(--color-text-secondary)">
                  {shortDate(p.date)}
                </text>
              </>
            )}
          </g>
        ))}
      </svg>
      <table className="sr-only">
        <caption>{label} ({unit})</caption>
        <tbody>
          {sorted.map((p, i) => (
            <tr key={p.date + i}>
              <th scope="row">{shortDate(p.date)}</th>
              <td>{fmt(p.value, decimals)} {unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
