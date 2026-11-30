export interface Meal {
  id: string
  name: string
  /** "07:30" */
  time: string
  /** Um alimento por linha, como o nutricionista escreveu ("Frango grelhado — 150 g"). */
  items: string[]
  notes: string
}

export interface NutritionPlan {
  id: string | null
  studentId: string
  /** Profissional que elaborou o plano (nutricionista + CRN). O personal repassa. */
  sourceName: string
  calories: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
  waterMl: number | null
  meals: Meal[]
  generalNotes: string
  updatedAt: string | null
}

export function emptyNutritionPlan(studentId: string): NutritionPlan {
  return {
    id: null,
    studentId,
    sourceName: '',
    calories: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
    waterMl: null,
    meals: [],
    generalNotes: '',
    updatedAt: null,
  }
}

/** Ícone pela hora da refeição (manhã, tarde, noite). */
export function mealIcon(time: string): string {
  const h = Number(time.split(':')[0])
  if (Number.isNaN(h)) return 'restaurant'
  if (h < 10) return 'light_mode'
  if (h < 15) return 'wb_sunny'
  if (h < 19) return 'coffee'
  return 'dark_mode'
}

/** Refeições em ordem de horário (sem horário vão para o fim). */
export function sortMeals(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
}

/** Data local "YYYY-MM-DD" (a marcação de refeição é por dia do aluno, não UTC). */
export function localDay(date: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}
