import { describe, expect, it } from 'vitest'
import { seriesFor } from '../domain/bodySeries'
import { createEmptyAnthropometry, createEmptyBiometrics, type PhysicalAssessment } from '@/types/domain'

const a = (date: string, weightKg: number | null, status: 'completed' | 'draft' = 'completed') =>
  ({ id: date, studentId: 's', evaluatorId: 't', createdAt: date, updatedAt: date, status, visualRecords: [],
     biometrics: { ...createEmptyBiometrics(), weightKg }, anthropometry: createEmptyAnthropometry() }) as PhysicalAssessment

describe('série de evolução corporal', () => {
  it('só avaliações concluídas e com o número preenchido', () => {
    const pts = seriesFor([a('2026-01-01', 80), a('2026-02-01', null), a('2026-03-01', 78, 'draft'), a('2026-04-01', 76)], 'weightKg')
    expect(pts.map((p) => p.value)).toEqual([80, 76])
  })

  it('ordena da mais antiga para a mais recente mesmo com a lista invertida', () => {
    const pts = seriesFor([a('2026-04-01', 76), a('2026-01-01', 80)], 'weightKg')
    expect(pts.map((p) => p.value)).toEqual([80, 76])
  })
})
