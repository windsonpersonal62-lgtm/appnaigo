import { useState } from 'react'
import { Selector } from '@astryxdesign/core/Selector'
import { DateInput } from '@astryxdesign/core/DateInput'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useAsyncData } from '@/hooks/useAsyncData'
import { createPeriodization, PERIODIZATION_TEMPLATES, type PeriodizationTemplateId } from '../domain/periodization'
import type { WorkoutPlan } from '../domain/workout.types'
import { workoutTemplateRepository } from '../repositories/workoutTemplateRepository'

function nextMonday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Ciclo da ficha (periodização) + modelos. Fica no topo do montador: o personal define o
 * mesociclo, aplica um modelo pronto ou salva esta ficha como modelo para outros alunos.
 */
export function PlanCyclePanel({ plan, updatePlan }: { plan: WorkoutPlan; updatePlan: (patch: Partial<WorkoutPlan>) => void }) {
  const [refresh, setRefresh] = useState(0)
  const [templateName, setTemplateName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const { data: templates } = useAsyncData(() => workoutTemplateRepository.list(), [refresh])
  const p = plan.periodization ?? null

  async function saveTemplate() {
    if (!templateName.trim()) return setNotice('Dê um nome ao modelo.')
    try {
      await workoutTemplateRepository.saveFromPlan(templateName, plan)
      setTemplateName('')
      setNotice('Modelo salvo. Ele aparece em “Aplicar modelo” na ficha de qualquer aluno.')
      setRefresh((n) => n + 1)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível salvar o modelo.')
    }
  }

  function applyTemplate(id: string) {
    const t = templates?.find((x) => x.id === id)
    if (!t) return
    if (plan.divisions.some((d) => d.entries.length > 0) && !window.confirm(`Aplicar “${t.name}”? Os treinos atuais deste rascunho serão substituídos.`)) return
    updatePlan({
      objective: t.objective || plan.objective,
      weeklyFrequency: t.weeklyFrequency ?? plan.weeklyFrequency,
      notes: t.notes || plan.notes,
      divisions: structuredClone(t.divisions),
      periodization: t.periodization ? { ...t.periodization, startDate: nextMonday() } : plan.periodization,
    })
    setNotice(`Modelo “${t.name}” aplicado ao rascunho. Revise e publique.`)
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Icon name="event_repeat" className="text-[22px] text-action-primary" />
        <h2 className="font-display text-lg font-bold">Ciclo e modelos</h2>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Selector
          label="Periodização"
          size="lg"
          value={p?.template ?? 'none'}
          onChange={(v) =>
            updatePlan({
              periodization:
                !v || v === 'none' ? null : createPeriodization(v as PeriodizationTemplateId, p?.startDate ?? nextMonday()),
            })
          }
          options={[
            { value: 'none', label: 'Sem periodização' },
            ...Object.entries(PERIODIZATION_TEMPLATES).map(([id, t]) => ({ value: id, label: t.name })),
          ]}
        />
        {p && (
          <DateInput label="Início do ciclo" value={p.startDate as never} onChange={(v) => v && updatePlan({ periodization: { ...p, startDate: v } })} />
        )}
      </div>

      {p && (
        <div>
          <p className="mb-2 text-sm text-text-secondary">{PERIODIZATION_TEMPLATES[p.template]?.description}</p>
          <ol className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {p.weeks.map((w, i) => (
              <li key={i} className="rounded-xl bg-surface-high p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Semana {i + 1}</p>
                <p className="font-semibold text-text-primary">{w.label}</p>
                <p className="text-sm text-text-secondary">
                  {w.reps} reps · {Math.round(w.intensity * 100)}% carga
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 md:grid-cols-2">
        {templates && templates.length > 0 && (
          <Selector
            label="Aplicar modelo"
            size="lg"
            value={undefined as never}
            placeholder="Escolha um modelo salvo"
            onChange={(v) => v && applyTemplate(v)}
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
          />
        )}
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input label="Salvar esta ficha como modelo" placeholder="Ex.: Hipertrofia ABC iniciante" value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          </div>
          <Button variant="secondary" onClick={() => void saveTemplate()}>
            Salvar
          </Button>
        </div>
      </div>
      {notice && <p role="status" className="text-sm text-action-primary">{notice}</p>}
    </Card>
  )
}
