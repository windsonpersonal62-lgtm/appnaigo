import { describe, expect, it } from 'vitest'
import { currentPhase, createPeriodization, isCycleFinished } from '../domain/periodization'
import { parseRepRange, suggestLoad } from '../domain/progression'
import type { SetLog } from '../domain/workoutLog.types'

const s = (reps: number, weightKg: number | null, done = true) => ({ reps, weightKg, done }) as SetLog
const base = { prescribedReps: '8-12', equipment: 'Barra', bodyPart: 'Peito' }

describe('progressão dupla', () => {
  it('lê faixas de repetição', () => {
    expect(parseRepRange('8-12')).toEqual({ min: 8, max: 12 })
    expect(parseRepRange('10')).toEqual({ min: 10, max: 10 })
    expect(parseRepRange('até a falha')).toBeNull()
  })
  it('todas as séries no topo → sobe 2,5 kg na barra', () => {
    const r = suggestLoad({ ...base, lastSessionSets: [s(12, 40), s(12, 40), s(12, 40)] })
    expect(r).toMatchObject({ kind: 'increase', weightKg: 42.5 })
  })
  it('perna na máquina sobe 5 kg; halteres 2 kg', () => {
    expect(suggestLoad({ ...base, bodyPart: 'Coxas', equipment: 'Máquina', lastSessionSets: [s(12, 100)] }).weightKg).toBe(105)
    expect(suggestLoad({ ...base, equipment: 'Halteres', lastSessionSets: [s(12, 14)] }).weightKg).toBe(16)
  })
  it('no meio da faixa → mantém', () => {
    expect(suggestLoad({ ...base, lastSessionSets: [s(12, 40), s(10, 40)] })).toMatchObject({ kind: 'keep', weightKg: 40 })
  })
  it('muito abaixo do piso → baixa', () => {
    expect(suggestLoad({ ...base, lastSessionSets: [s(5, 40)] })).toMatchObject({ kind: 'decrease', weightKg: 37.5 })
  })
  it('deload aplica 70%', () => {
    expect(suggestLoad({ ...base, isDeload: true, intensity: 0.7, lastSessionSets: [s(12, 40)] })).toMatchObject({ kind: 'deload', weightKg: 28 })
  })
  it('primeira vez não inventa carga', () => {
    expect(suggestLoad({ ...base, lastSessionSets: [] })).toMatchObject({ kind: 'first', weightKg: null })
  })
  it('série não feita não conta', () => {
    expect(suggestLoad({ ...base, lastSessionSets: [s(12, 40), s(6, 40, false)] }).kind).toBe('increase')
  })
})

describe('periodização', () => {
  const p = createPeriodization('linear4', '2026-11-30')
  it('semana corrente', () => {
    expect(currentPhase(p, new Date(2026, 10, 30))?.weekNumber).toBe(1)
    expect(currentPhase(p, new Date(2026, 11, 22))).toMatchObject({ weekNumber: 4, isDeload: true })
  })
  it('fora do ciclo', () => {
    expect(currentPhase(p, new Date(2026, 10, 29))).toBeNull()
    expect(currentPhase(p, new Date(2026, 11, 28))).toBeNull()
    expect(isCycleFinished(p, new Date(2026, 11, 28))).toBe(true)
  })
})
