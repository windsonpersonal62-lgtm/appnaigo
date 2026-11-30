import { useAsyncData } from '@/hooks/useAsyncData'
import { Card } from '@/components/ui/Card'
import { LineChart } from '@/components/charts/LineChart'
import { weeklyVolume } from '../domain/weeklyVolume'
import { workoutLogRepository } from '../repositories/workoutLogRepository'

/** Volume semanal de treino (últimas 8 semanas). Serve ao aluno (home) e ao personal (ficha do aluno). */
export function WeeklyVolumeChart({ studentId, title = 'Volume por semana' }: { studentId: string | null | undefined; title?: string }) {
  const { status, data } = useAsyncData(async () => {
    if (!studentId) return null
    const since = new Date(Date.now() - 8 * 7 * 864e5).toISOString()
    const logs = await workoutLogRepository.listSessions(studentId, { from: since, limit: 100 })
    const sets = await workoutLogRepository.listSetsForSessions(logs.map((l) => l.id))
    return weeklyVolume(logs, sets)
  }, [studentId])

  if (status !== 'ready' || !data || data.every((w) => w.sessions === 0)) return null
  const total = data.reduce((sum, w) => sum + w.sessions, 0)
  const thisWeek = data[data.length - 1]

  return (
    <Card tone="surface" className="rounded-xl p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <span className="text-xs text-text-secondary">{total} treinos em 8 semanas</span>
      </div>
      <p className="mb-2 text-sm text-text-secondary">
        Esta semana: <b className="text-text-primary">{thisWeek.volumeKg.toLocaleString('pt-BR')} kg</b> em {thisWeek.sessions}{' '}
        {thisWeek.sessions === 1 ? 'treino' : 'treinos'}
      </p>
      <LineChart points={data.map((w) => ({ date: w.weekStart, value: w.volumeKg }))} label="Volume semanal" unit="kg" decimals={0} />
    </Card>
  )
}
