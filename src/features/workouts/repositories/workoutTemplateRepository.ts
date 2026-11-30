import { getSupabase } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'
import { normalizePeriodization, type Periodization } from '../domain/periodization'
import type { WorkoutDivision, WorkoutPlan } from '../domain/workout.types'

export interface WorkoutTemplate {
  id: string
  name: string
  objective: string
  weeklyFrequency: number | null
  notes: string
  divisions: WorkoutDivision[]
  periodization: Periodization | null
  updatedAt: string
}

/** Modelos de ficha do personal logado (RLS: só os dele). */
export const workoutTemplateRepository = {
  async list(): Promise<WorkoutTemplate[]> {
    const { data, error } = await getSupabase().from('workout_templates').select('*').order('updated_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      objective: row.objective,
      weeklyFrequency: row.weekly_frequency,
      notes: row.notes,
      divisions: row.divisions as unknown as WorkoutDivision[],
      periodization: normalizePeriodization(row.periodization),
      updatedAt: row.updated_at,
    }))
  },

  /** Salva a ficha atual como modelo (sem aluno, sem data de início do ciclo). */
  async saveFromPlan(name: string, plan: WorkoutPlan): Promise<void> {
    const { error } = await getSupabase()
      .from('workout_templates')
      .insert({
        name: name.trim(),
        objective: plan.objective,
        weekly_frequency: plan.weeklyFrequency,
        notes: plan.notes,
        divisions: plan.divisions as unknown as Json,
        periodization: (plan.periodization ?? null) as unknown as Json,
      })
    if (error) throw error
  },

  async remove(id: string): Promise<void> {
    const { error } = await getSupabase().from('workout_templates').delete().eq('id', id)
    if (error) throw error
  },
}
