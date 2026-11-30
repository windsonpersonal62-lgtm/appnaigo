import { getSupabase } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'
import { notify } from '@/lib/push'
import { emptyNutritionPlan, localDay, type Meal, type NutritionPlan } from '../domain/nutrition.types'

function normalizeMeals(value: unknown): Meal[] {
  if (!Array.isArray(value)) return []
  return value.map((m: Partial<Meal>, i) => ({
    id: typeof m.id === 'string' ? m.id : `m${i}`,
    name: m.name ?? '',
    time: m.time ?? '',
    items: Array.isArray(m.items) ? m.items.filter((x): x is string => typeof x === 'string') : [],
    notes: m.notes ?? '',
  }))
}

/** Plano alimentar no Supabase. RLS: o personal do aluno edita; o aluno só lê o próprio. */
export const nutritionRepository = {
  async getPlan(studentId: string): Promise<NutritionPlan | null> {
    const { data, error } = await getSupabase().from('nutrition_plans').select('*').eq('student_id', studentId).maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      id: data.id,
      studentId: data.student_id,
      sourceName: data.source_name,
      calories: data.calories,
      proteinG: data.protein_g,
      carbsG: data.carbs_g,
      fatG: data.fat_g,
      waterMl: data.water_ml,
      meals: normalizeMeals(data.meals),
      generalNotes: data.general_notes,
      updatedAt: data.updated_at,
    }
  },

  async getPlanOrEmpty(studentId: string): Promise<NutritionPlan> {
    return (await this.getPlan(studentId)) ?? emptyNutritionPlan(studentId)
  },

  async savePlan(plan: NutritionPlan): Promise<void> {
    const meals = plan.meals.map((m) => ({ ...m, name: m.name.trim(), items: m.items.map((i) => i.trim()).filter(Boolean) }))
    const { error } = await getSupabase()
      .from('nutrition_plans')
      .upsert(
        {
          student_id: plan.studentId,
          source_name: plan.sourceName.trim(),
          calories: plan.calories,
          protein_g: plan.proteinG,
          carbs_g: plan.carbsG,
          fat_g: plan.fatG,
          water_ml: plan.waterMl,
          meals: meals as unknown as Json,
          general_notes: plan.generalNotes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id' },
      )
    if (error) throw error
    notify({ type: 'nutrition_updated', student_id: plan.studentId })
  },

  /** Refeições marcadas como feitas no dia (padrão: hoje). */
  async checkedMeals(studentId: string, day: string = localDay()): Promise<Set<string>> {
    const { data, error } = await getSupabase().from('meal_checks').select('meal_id').eq('student_id', studentId).eq('day', day)
    if (error) throw error
    return new Set((data ?? []).map((r) => r.meal_id))
  },

  async setMealChecked(studentId: string, mealId: string, checked: boolean, day: string = localDay()): Promise<void> {
    const q = getSupabase().from('meal_checks')
    const { error } = checked
      ? await q.upsert({ student_id: studentId, meal_id: mealId, day }, { onConflict: 'student_id,meal_id,day' })
      : await q.delete().eq('student_id', studentId).eq('meal_id', mealId).eq('day', day)
    if (error) throw error
  },

  /** Quantas refeições o aluno marcou em cada um dos últimos `days` dias (para o personal). */
  async adherence(studentId: string, days = 7): Promise<Record<string, number>> {
    const since = localDay(new Date(Date.now() - (days - 1) * 864e5))
    const { data, error } = await getSupabase().from('meal_checks').select('day').eq('student_id', studentId).gte('day', since)
    if (error) throw error
    const out: Record<string, number> = {}
    for (const r of data ?? []) out[r.day] = (out[r.day] ?? 0) + 1
    return out
  },
}
