import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useExerciseCatalog } from '../hooks/useExerciseCatalog'
import { mondayOf, weeklySetsByGroup, type GroupWeek } from '../domain/weeklySets'
import { workoutLogRepository } from '../repositories/workoutLogRepository'
import { workoutPlanRepository } from '../repositories/workoutPlanRepository'

const day = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')

/** Uma fileira de quadradinhos: cheio = série feita, vazio = série da ficha que falta. */
function Squares({ row }: { row: GroupWeek }) {
  const total = Math.max(row.done, row.planned)
  return (
    <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${row.done} séries feitas${row.planned ? ` de ${row.planned} previstas` : ''}`}>
      {Array.from({ length: total }, (_, i) => {
        const filled = i < row.done
        const extra = i >= row.planned && row.planned > 0
        return (
          <span
            key={i}
            className={`h-[18px] w-[18px] rounded-[5px] border ${
              filled
                ? extra
                  ? 'border-success bg-success'
                  : 'border-action-primary bg-action-primary'
                : 'border-border bg-transparent'
            }`}
          />
        )
      })}
    </div>
  )
}

/**
 * Séries da semana por agrupamento muscular (peito, tríceps, ombros…): um quadradinho por série.
 * Cheio = feita; vazio = prevista na ficha e ainda não feita; verde = além da ficha. Serve ao aluno
 * (home) e ao personal (ficha do aluno).
 */
export function WeeklySetsByGroup({
  studentId,
  title = 'Séries da semana',
  refreshKey = 0,
  compact = false,
}: {
  studentId: string | null | undefined
  title?: string
  /** Muda quando algo novo foi salvo (ex.: série marcada na execução) → recarrega os números. */
  refreshKey?: string | number
  /** Sem navegação de semana, para caber dentro da tela de treino. */
  compact?: boolean
}) {
  const [offset, setOffset] = useState(0)
  const weekStart = useMemo(() => {
    const m = mondayOf(new Date())
    m.setDate(m.getDate() + offset * 7)
    return m
  }, [offset])
  const { catalog } = useExerciseCatalog()

  const { status, data } = useAsyncData(async () => {
    if (!studentId) return null
    const from = new Date(weekStart)
    const to = new Date(weekStart)
    to.setDate(to.getDate() + 7)
    const [sets, plan] = await Promise.all([
      workoutLogRepository.listDoneSetsBetween(studentId, from.toISOString(), to.toISOString()),
      workoutPlanRepository.findPublished(studentId),
    ])
    return { sets, plan }
  }, [studentId, weekStart.getTime(), refreshKey])

  const rows = useMemo(() => {
    if (!data || !catalog) return null
    const targets = new Map(catalog.exercises.map((e) => [e.id, e.target]))
    return weeklySetsByGroup({ ...data, weekStart, targetOf: (id) => targets.get(id) })
  }, [data, catalog, weekStart])

  const end = new Date(weekStart)
  end.setDate(end.getDate() + 6)
  const totalDone = rows?.reduce((s, r) => s + r.done, 0) ?? 0
  const totalPlanned = rows?.reduce((s, r) => s + r.planned, 0) ?? 0
  const loading = status === 'loading' || !rows

  return (
    <Card tone="surface" className="rounded-xl p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <div className={`flex items-center gap-1 ${compact ? 'hidden' : ''}`}>
          <button type="button" aria-label="Semana anterior" onClick={() => setOffset((o) => o - 1)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-high">
            <Icon name="chevron_left" />
          </button>
          <button type="button" disabled={offset === 0} aria-label="Próxima semana" onClick={() => setOffset((o) => o + 1)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-high disabled:opacity-30">
            <Icon name="chevron_right" />
          </button>
        </div>
      </div>
      <p className="mb-3 text-sm text-text-secondary">
        {offset === 0 ? 'Esta semana' : 'Semana'} · {day(weekStart)} a {day(end)}
        {!loading && totalPlanned > 0 && <> · <b className="text-text-primary">{totalDone}</b> de {totalPlanned} séries</>}
        {!loading && totalPlanned === 0 && totalDone > 0 && <> · <b className="text-text-primary">{totalDone}</b> séries</>}
      </p>

      {loading && <p className="py-4 text-center text-sm text-text-secondary">Carregando…</p>}
      {!loading && rows.length === 0 && (
        <p className="py-4 text-center text-sm text-text-secondary">Nenhuma série registrada nesta semana.</p>
      )}
      {!loading && rows.length > 0 && (
        <ul className="flex flex-col gap-3.5">
          {rows.map((row) => (
            <li key={row.group}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="font-semibold text-text-primary">{row.group}</span>
                <span className="text-xs text-text-secondary">
                  {row.done}
                  {row.planned > 0 && `/${row.planned}`} {row.done === 1 ? 'série' : 'séries'}
                  {row.exercises > 0 && ` · ${row.exercises} ${row.exercises === 1 ? 'exercício' : 'exercícios'}`}
                </span>
              </div>
              <Squares row={row} />
            </li>
          ))}
        </ul>
      )}
      {!loading && rows.length > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-text-secondary">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-action-primary" /> feita</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] border border-border" /> falta (da ficha)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-success" /> além da ficha</span>
        </p>
      )}
    </Card>
  )
}
