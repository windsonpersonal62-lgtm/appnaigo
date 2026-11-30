import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { TextArea } from '@astryxdesign/core/TextArea'
import { TimeInput } from '@astryxdesign/core/TimeInput'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useAsyncData } from '@/hooks/useAsyncData'
import { generateId } from '@/lib/generateId'
import { buildStudentDetailPath } from '@/app/router/routes'
import { studentRepository } from '@/features/students/repositories/studentRepository'
import { localDay, sortMeals, type Meal, type NutritionPlan } from '../domain/nutrition.types'
import { nutritionRepository } from '../repositories/nutritionRepository'

const DEFAULT_MEALS: [string, string][] = [
  ['Café da manhã', '07:00'],
  ['Lanche da manhã', '10:00'],
  ['Almoço', '12:30'],
  ['Lanche da tarde', '16:00'],
  ['Jantar', '20:00'],
]

const toNum = (v: string): number | null => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v.replace(',', '.')))))

/**
 * Plano alimentar do aluno, editado pelo personal. A prescrição nutricional é do nutricionista
 * (CFN): o personal transcreve/repassa o plano e informa quem o elaborou.
 */
export function TrainerNutritionPage() {
  const { studentId } = useParams<{ studentId: string }>()
  const { status, data, errorMessage } = useAsyncData(async () => {
    if (!studentId) throw new Error('Aluno não informado.')
    const [student, plan, adherence] = await Promise.all([
      studentRepository.findById(studentId),
      nutritionRepository.getPlanOrEmpty(studentId),
      nutritionRepository.adherence(studentId, 7),
    ])
    const now = Date.now()
    const days = Array.from({ length: 7 }, (_, i) => localDay(new Date(now - (6 - i) * 864e5)))
    return { student, plan, adherence, days }
  }, [studentId])
  const [plan, setPlan] = useState<NutritionPlan | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (data) setPlan(data.plan)
  }, [data])

  if (status === 'error') return <ErrorState title="Não foi possível abrir o plano alimentar" description={errorMessage} />
  if (status === 'loading' || !data || !plan) return <LoadingState label="Carregando plano alimentar…" />

  const set = (patch: Partial<NutritionPlan>) => setPlan((p) => (p ? { ...p, ...patch } : p))
  const setMeal = (id: string, patch: Partial<Meal>) => set({ meals: plan.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
  const addMeal = (name = '', time = '') => set({ meals: [...plan.meals, { id: generateId(), name, time, items: [], notes: '' }] })

  async function save() {
    if (!plan) return
    if (plan.meals.some((m) => !m.name.trim())) return setNotice('Toda refeição precisa de um nome.')
    setSaving(true)
    setNotice(null)
    try {
      await nutritionRepository.savePlan({ ...plan, meals: sortMeals(plan.meals) })
      setNotice('Plano salvo. O aluno já vê a versão nova (e recebe um aviso, se ativou as notificações).')
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const mealsCount = plan.meals.length || 1

  return (
    <div className="mx-auto max-w-container-max px-margin-mobile py-8 pb-32 md:px-margin-desktop">
      <Link to={buildStudentDetailPath(studentId!)} className="mb-2 inline-flex items-center gap-1 text-sm text-text-secondary">
        <Icon name="arrow_back" className="text-[18px]" /> {data.student?.name ?? 'Aluno'}
      </Link>
      <PageHeader eyebrow="Alimentação" title="Plano alimentar" />

      <Card tone="surface" className="mb-4 flex gap-3 border border-warning/30 bg-warning/10">
        <Icon name="info" className="shrink-0 text-warning" />
        <p className="text-sm text-text-primary">
          A prescrição de dieta é do <b>nutricionista</b> (CFN). Aqui você repassa ao aluno o plano que ele recebeu e informa quem
          o elaborou.
        </p>
      </Card>

      {plan.meals.length > 0 && (
        <Card className="mb-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">Refeições marcadas pelo aluno · 7 dias</p>
          <div className="grid grid-cols-7 gap-1.5">
            {data.days.map((d) => {
              const n = data.adherence[d] ?? 0
              return (
                <div key={d} className="flex flex-col items-center gap-1">
                  <div className="flex h-16 w-full items-end overflow-hidden rounded-md bg-surface-high">
                    <div className="w-full rounded-md bg-action-primary" style={{ height: `${Math.min(100, (n / mealsCount) * 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-text-secondary">{new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { weekday: 'narrow' })}</span>
                  <span className="text-[11px] font-semibold text-text-primary">{n}</span>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <Card className="mb-4 flex flex-col gap-4">
        <Input
          label="Elaborado por"
          placeholder="Ex.: Dra. Ana Souza — CRN-3 12345"
          value={plan.sourceName}
          onChange={(e) => set({ sourceName: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {(
            [
              ['calories', 'Calorias (kcal)'],
              ['proteinG', 'Proteínas (g)'],
              ['carbsG', 'Carboidratos (g)'],
              ['fatG', 'Gorduras (g)'],
              ['waterMl', 'Água (ml)'],
            ] as const
          ).map(([key, label]) => (
            <Input
              key={key}
              label={label}
              type="number"
              inputMode="numeric"
              value={plan[key] === null ? '' : String(plan[key])}
              onChange={(e) => set({ [key]: toNum(e.target.value) } as Partial<NutritionPlan>)}
            />
          ))}
        </div>
      </Card>

      <h2 className="mb-3 mt-6 font-display text-lg font-bold">Refeições</h2>
      {plan.meals.length === 0 && (
        <Card className="mb-4 flex flex-col items-start gap-3">
          <p className="text-sm text-text-secondary">Nenhuma refeição ainda. Comece pelas 5 refeições padrão e ajuste.</p>
          <Button variant="secondary" onClick={() => set({ meals: DEFAULT_MEALS.map(([name, time]) => ({ id: generateId(), name, time, items: [], notes: '' })) })}>
            <Icon name="playlist_add" /> Usar 5 refeições padrão
          </Button>
        </Card>
      )}

      <div className="flex flex-col gap-4">
        {plan.meals.map((meal) => (
          <Card key={meal.id} className="flex flex-col gap-3">
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <Input label="Refeição" placeholder="Ex.: Almoço" value={meal.name} onChange={(e) => setMeal(meal.id, { name: e.target.value })} />
              </div>
              <div className="w-32 shrink-0">
                <TimeInput label="Horário" value={(meal.time || undefined) as never} onChange={(v) => setMeal(meal.id, { time: v ? v.slice(0, 5) : '' })} />
              </div>
              <button
                type="button"
                aria-label={`Remover ${meal.name || 'refeição'}`}
                onClick={() => window.confirm('Remover esta refeição?') && set({ meals: plan.meals.filter((m) => m.id !== meal.id) })}
                className="mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-error hover:bg-surface-high"
              >
                <Icon name="delete" />
              </button>
            </div>
            <TextArea
              label="Alimentos (um por linha)"
              rows={Math.max(3, meal.items.length + 1)}
              placeholder="Ex.: Arroz — 4 colheres (um alimento por linha)"
              value={meal.items.join('\n')}
              onChange={(v) => setMeal(meal.id, { items: v.split('\n') })}
            />
            <Input label="Observação (opcional)" placeholder="Ex.: pode trocar o frango por peixe" value={meal.notes} onChange={(e) => setMeal(meal.id, { notes: e.target.value })} />
          </Card>
        ))}
      </div>

      <Button variant="secondary" className="mt-4" onClick={() => addMeal()}>
        <Icon name="add" /> Adicionar refeição
      </Button>

      <Card className="mt-6">
        <TextArea label="Orientações gerais" isOptional value={plan.generalNotes} onChange={(v) => set({ generalNotes: v })} placeholder="Ex.: beber água ao longo do dia; evitar frituras" />
      </Card>

      <div className="glass-chrome fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.25rem)] z-30 flex items-center gap-3 rounded-2xl p-3 shadow-glass-lg ring-1 ring-white/10 md:bottom-6 md:left-auto md:right-6 md:w-96">
        <p className="min-w-0 flex-1 text-sm text-text-secondary" role="status">
          {notice ?? (plan.updatedAt ? `Salvo em ${new Date(plan.updatedAt).toLocaleDateString('pt-BR')}` : 'Ainda não salvo')}
        </p>
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </div>
  )
}
