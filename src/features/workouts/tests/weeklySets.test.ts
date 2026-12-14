import { describe, expect, it } from 'vitest'
import { groupOfTarget, weeklySetsByGroup } from '../domain/weeklySets'
import type { WorkoutPlan } from '../domain/workout.types'
import type { SetLog, WorkoutLog } from '../domain/workoutLog.types'

const monday = new Date(2026, 10, 23) // seg 23/11
const log = (id: string, d: Date) => ({ id, startedAt: d.toISOString() }) as WorkoutLog
const set = (workoutLogId: string, exerciseId: string, done = true, completedAt: string | null = null) => ({ workoutLogId, exerciseId, done, completedAt }) as SetLog
const targets: Record<string, string> = { sup: 'Peitoral', inc: 'Peitoral superior', tri: 'Tríceps', des: 'Deltoides', cardio: 'Sistema cardiovascular' }
const targetOf = (id: string) => targets[id]
const plan = { divisions: [{ id: 'A', entries: [{ exerciseId: 'sup', sets: 4 }, { exerciseId: 'tri', sets: 3 }] }] } as unknown as WorkoutPlan

describe('séries semanais por agrupamento', () => {
  it('conta só séries feitas, da semana, e agrupa Peitoral + Peitoral superior em Peito', () => {
    const logs = [log('a', new Date(2026, 10, 24)), log('velha', new Date(2026, 10, 16))]
    const sets = [set('a', 'sup'), set('a', 'sup'), set('a', 'inc'), set('a', 'sup', false), set('velha', 'sup'), set('a', 'cardio')]
    const r = weeklySetsByGroup({ logs, sets, plan: null, weekStart: monday, targetOf })
    expect(r).toEqual([{ group: 'Peito', done: 3, planned: 0, exercises: 2 }])
  })
  it('traz o previsto da ficha, inclusive para quem ainda não treinou o grupo', () => {
    const logs = [log('a', new Date(2026, 10, 25))]
    const r = weeklySetsByGroup({ logs, sets: [set('a', 'sup')], plan, weekStart: monday, targetOf })
    expect(r).toEqual([
      { group: 'Peito', done: 1, planned: 4, exercises: 1 },
      { group: 'Tríceps', done: 0, planned: 3, exercises: 0 },
    ])
  })
  it('semana seguinte começa zerada', () => {
    const next = new Date(2026, 10, 30)
    const r = weeklySetsByGroup({ logs: [log('a', new Date(2026, 10, 25))], sets: [set('a', 'sup')], plan: null, weekStart: next, targetOf })
    expect(r).toEqual([])
  })
  it('conta pelo dia da série, não pelo da sessão (sessão deixada aberta de semana passada)', () => {
    const logs = [log('aberta', new Date(2026, 10, 16))]
    const sets = [set('aberta', 'sup', true, new Date(2026, 10, 25, 9).toISOString()), set('aberta', 'sup', true, new Date(2026, 10, 17, 9).toISOString())]
    const r = weeklySetsByGroup({ logs, sets, plan: null, weekStart: monday, targetOf })
    expect(r).toEqual([{ group: 'Peito', done: 1, planned: 0, exercises: 1 }])
  })
  it('mapeia alvos do catálogo e ignora cardio', () => {
    expect(groupOfTarget('Dorsais')).toBe('Costas')
    expect(groupOfTarget('Deltoide posterior')).toBe('Ombros')
    expect(groupOfTarget('Sistema cardiovascular')).toBeNull()
  })
})
