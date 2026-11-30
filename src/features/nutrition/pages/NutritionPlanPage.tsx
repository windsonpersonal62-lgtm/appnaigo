import { useEffect, useState } from 'react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useAuthUser } from '@/lib/supabase/useAuthUser'
import { mealIcon, sortMeals } from '../domain/nutrition.types'
import { nutritionRepository } from '../repositories/nutritionRepository'

/** Plano alimentar do aluno: metas do dia, refeições do plano e marcação do que já comeu hoje. */
export function NutritionPlanPage() {
  const { userId } = useAuthUser()
  const { status, data, errorMessage } = useAsyncData(async () => {
    if (!userId) return null
    const [plan, checked] = await Promise.all([nutritionRepository.getPlan(userId), nutritionRepository.checkedMeals(userId)])
    return { plan, checked }
  }, [userId])
  const [checked, setChecked] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (data) setChecked(data.checked)
  }, [data])

  async function toggle(mealId: string) {
    if (!userId) return
    const willCheck = !checked.has(mealId)
    const apply = (check: boolean) =>
      setChecked((cur) => {
        const next = new Set(cur)
        if (check) next.add(mealId)
        else next.delete(mealId)
        return next
      })
    apply(willCheck)
    try {
      await nutritionRepository.setMealChecked(userId, mealId, willCheck)
    } catch {
      // Desfaz se o banco recusar — a tela não pode mostrar como salvo o que não foi.
      apply(!willCheck)
    }
  }

  if (status === 'error') return <ErrorState title="Não foi possível carregar o plano alimentar" description={errorMessage} />
  if (status === 'loading' || !data) return <LoadingState label="Carregando plano alimentar…" />

  const plan = data.plan
  if (!plan || plan.meals.length === 0) {
    return (
      <div className="mx-auto max-w-container-max px-margin-mobile py-8 md:px-margin-desktop">
        <PageHeader title="Plano alimentar" />
        <EmptyState
          icon="restaurant"
          title="Seu plano ainda não chegou"
          description="Quando seu personal cadastrar o plano alimentar (feito pelo seu nutricionista), ele aparece aqui."
        />
      </div>
    )
  }

  const meals = sortMeals(plan.meals)
  const done = meals.filter((m) => checked.has(m.id)).length
  const macros: [string, number | null, string][] = [
    ['Proteínas', plan.proteinG, 'g'],
    ['Carboidratos', plan.carbsG, 'g'],
    ['Gorduras', plan.fatG, 'g'],
    ['Água', plan.waterMl ? plan.waterMl / 1000 : null, 'L'],
  ]

  return (
    <div className="mx-auto max-w-container-max px-margin-mobile py-8 md:px-margin-desktop">
      <PageHeader
        title="Plano alimentar"
        description={plan.sourceName ? `Elaborado por ${plan.sourceName}` : 'Repassado pelo seu personal'}
      />

      <Card className="mb-4 flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">Hoje</span>
          <span className="text-sm font-semibold text-text-primary">
            {done} de {meals.length} refeições
          </span>
        </div>
        <ProgressBar value={(done / meals.length) * 100} label="Refeições feitas hoje" />
        {plan.calories !== null && (
          <p className="text-sm text-text-secondary">
            Meta do dia: <b className="text-text-primary">{plan.calories.toLocaleString('pt-BR')} kcal</b>
          </p>
        )}
      </Card>

      {macros.some(([, v]) => v !== null) && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {macros
            .filter(([, v]) => v !== null)
            .map(([label, value, unit]) => (
              <Card key={label} className="flex flex-col gap-1">
                <span className="text-xs text-text-secondary">{label}</span>
                <span className="font-display text-2xl font-bold text-text-primary">
                  {(value as number).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
                  <span className="text-sm font-medium text-text-secondary"> {unit}</span>
                </span>
              </Card>
            ))}
        </div>
      )}

      <div className="flex flex-col gap-4">
        {meals.map((meal) => {
          const isChecked = checked.has(meal.id)
          return (
            <Card key={meal.id} tone="elevated" className={`flex flex-col gap-3 transition-opacity ${isChecked ? 'opacity-70' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-high text-action-primary">
                    <Icon name={mealIcon(meal.time)} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold leading-snug text-text-primary">{meal.name}</h3>
                    {meal.time && <p className="text-sm text-text-secondary">{meal.time}</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void toggle(meal.id)}
                  aria-pressed={isChecked}
                  aria-label={isChecked ? `Desmarcar ${meal.name}` : `Marcar ${meal.name} como feita`}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors active:scale-90 ${
                    isChecked ? 'border-action-primary bg-action-primary text-action-primary-foreground' : 'border-border text-text-secondary'
                  }`}
                >
                  <Icon name="check" />
                </button>
              </div>
              {meal.items.length > 0 && (
                <ul className="flex flex-col gap-2 border-t border-border pt-3">
                  {meal.items.map((item, i) => (
                    <li key={i} className="flex gap-2 text-[15px] text-text-primary">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-text-secondary" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {meal.notes && <p className="text-sm text-text-secondary">{meal.notes}</p>}
            </Card>
          )
        })}
      </div>

      {plan.generalNotes && (
        <Card className="mt-6">
          <h2 className="mb-1 font-semibold text-text-primary">Orientações</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{plan.generalNotes}</p>
        </Card>
      )}
    </div>
  )
}
