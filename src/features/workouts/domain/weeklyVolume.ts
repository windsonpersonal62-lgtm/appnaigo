import type { SetLog, WorkoutLog } from './workoutLog.types'

export interface WeekVolume {
  /** Segunda-feira 00:00 local da semana, ISO. */
  weekStart: string
  volumeKg: number
  sessions: number
}

function mondayOf(iso: string): Date {
  const d = new Date(iso)
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m
}

/**
 * Volume (reps × carga das séries FEITAS) e treinos concluídos por semana, nas últimas `weeks`
 * semanas — semana sem treino aparece com 0 (um buraco na curva é informação, não erro).
 */
export function weeklyVolume(logs: WorkoutLog[], sets: SetLog[], weeks = 8, now: Date = new Date()): WeekVolume[] {
  const byLog = new Map(logs.map((log) => [log.id, log]))
  const current = mondayOf(now.toISOString())
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(current)
    start.setDate(start.getDate() - 7 * (weeks - 1 - i))
    return { weekStart: start.toISOString(), volumeKg: 0, sessions: 0 }
  })
  const indexOf = (iso: string) => {
    const diff = Math.round((current.getTime() - mondayOf(iso).getTime()) / (7 * 864e5))
    return weeks - 1 - diff
  }
  for (const log of logs) {
    if (!log.completedAt) continue
    const i = indexOf(log.startedAt)
    if (i >= 0 && i < weeks) buckets[i].sessions += 1
  }
  for (const set of sets) {
    const log = byLog.get(set.workoutLogId)
    if (!log || !set.done || set.reps === null || set.weightKg === null) continue
    const i = indexOf(log.startedAt)
    if (i >= 0 && i < weeks) buckets[i].volumeKg += set.reps * set.weightKg
  }
  return buckets.map((b) => ({ ...b, volumeKg: Math.round(b.volumeKg) }))
}
