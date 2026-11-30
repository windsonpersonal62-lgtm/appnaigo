import { describe, expect, it } from 'vitest'
import { applyAdjustments, countDone, type ExecutionExerciseGroup } from '../domain/workoutExecution'
import { normalizeAdjustments } from '../domain/workoutLog.types'
import type { WorkoutExerciseEntry } from '../domain/workout.types'

const entry = (exerciseId: string): WorkoutExerciseEntry => ({ exerciseId, sets: 3, reps: '10' })

describe('ajustes da sessão (pular/trocar)', () => {
  it('troca o id do prescrito pelo substituto e guarda o original', () => {
    const [a, b] = applyAdjustments([entry('0025'), entry('0043')], { skipped: [], substitutions: { '0025': '0047' } })
    expect(a.entry.exerciseId).toBe('0047')
    expect(a.replacedExerciseId).toBe('0025')
    expect(b.entry.exerciseId).toBe('0043')
    expect(b.replacedExerciseId).toBeUndefined()
  })

  it('marca o pulado e não mexe na prescrição', () => {
    const [a] = applyAdjustments([entry('0025')], { skipped: ['0025'], substitutions: {} })
    expect(a.skipped).toBe(true)
    expect(a.entry.sets).toBe(3)
  })

  it('exercício pulado não conta no progresso', () => {
    const row = (done: boolean) => ({ setIndex: 1, reps: '10', weightKg: '20', done, source: 'prescribed' as never })
    const groups = [
      { exerciseId: 'a', rows: [row(true), row(false)] },
      { exerciseId: 'b', rows: [row(false), row(false)], skipped: true },
    ] as unknown as ExecutionExerciseGroup[]
    expect(countDone(groups)).toEqual({ done: 1, total: 2 })
  })

  it('normaliza o jsonb vindo do banco', () => {
    expect(normalizeAdjustments(null)).toEqual({ skipped: [], substitutions: {} })
    expect(normalizeAdjustments({ skipped: ['x', 3], substitutions: { a: 'b' } })).toEqual({ skipped: ['x'], substitutions: { a: 'b' } })
  })
})
