import { describe, expect, it } from 'vitest'
import { weeklyVolume } from '../domain/weeklyVolume'
import type { SetLog, WorkoutLog } from '../domain/workoutLog.types'

const now = new Date(2026, 10, 27, 12) // sexta
const log = (id: string, d: Date, done = true) =>
  ({ id, startedAt: d.toISOString(), completedAt: done ? d.toISOString() : null }) as WorkoutLog
const set = (logId: string, reps: number | null, weightKg: number | null, done = true) =>
  ({ workoutLogId: logId, reps, weightKg, done }) as SetLog

describe('volume semanal', () => {
  it('soma só séries feitas e põe cada treino na sua semana', () => {
    const logs = [log('a', new Date(2026, 10, 24)), log('b', new Date(2026, 10, 17))]
    const sets = [set('a', 10, 50), set('a', 10, 50, false), set('a', 8, null), set('b', 5, 100)]
    const weeks = weeklyVolume(logs, sets, 4, now)
    expect(weeks.map((w) => w.volumeKg)).toEqual([0, 0, 500, 500])
    expect(weeks.map((w) => w.sessions)).toEqual([0, 0, 1, 1])
  })
  it('sessão aberta não conta como treino concluído', () => {
    expect(weeklyVolume([log('a', new Date(2026, 10, 25), false)], [], 2, now).map((w) => w.sessions)).toEqual([0, 0])
  })
})
