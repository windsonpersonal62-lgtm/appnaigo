import { useMemo, useState } from 'react'
import { BottomSheet } from '@astryxdesign/core/BottomSheet'
import { Input } from '@/components/ui/Input'
import { Icon } from '@/components/ui/Icon'
import { ExerciseMedia } from './ExerciseMedia'
import { filterExercises } from '../domain/exerciseCatalog'
import type { Exercise } from '../domain/exercise.types'

interface SwapExerciseSheetProps {
  /** Exercício prescrito que vai ser trocado (`null` = gaveta fechada). */
  current: Exercise | null
  catalog: Exercise[]
  isUndoable: boolean
  onPick: (exercise: Exercise | null) => void
  onClose: () => void
}

/**
 * Troca de exercício na hora do treino (aparelho ocupado, desconforto). Sugere primeiro os do mesmo
 * músculo-alvo e região; a busca procura no catálogo inteiro.
 */
export function SwapExerciseSheet({ current, catalog, isUndoable, onPick, onClose }: SwapExerciseSheetProps) {
  const [search, setSearch] = useState('')

  const options = useMemo(() => {
    if (!current) return []
    if (search.trim().length >= 2) return filterExercises(catalog, { search, bodyPart: null, equipment: null, target: null }).filter((e) => e.id !== current.id).slice(0, 20)
    // Troca boa é outro exercício de FORÇA para o mesmo músculo — alongamento no lugar de supino não
    // é troca. Mesmo equipamento primeiro (o aluno está perto dele), depois os demais.
    const isStretch = (e: Exercise) => /^alongamento/i.test(e.name)
    const pool = catalog.filter(
      (e) => e.id !== current.id && e.target === current.target && (isStretch(current) || !isStretch(e)),
    )
    const score = (e: Exercise) => (e.equipment === current.equipment ? 0 : 1) + (e.bodyPart === current.bodyPart ? 0 : 2)
    return [...pool].sort((a, b) => score(a) - score(b)).slice(0, 12)
  }, [catalog, current, search])

  return (
    <BottomSheet isOpen={current !== null} onOpenChange={(open) => !open && onClose()} label="Trocar exercício" height="tall">
      {current && (
        <div className="flex flex-col gap-4 px-1 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold">Trocar exercício</h2>
            <p className="text-sm text-text-secondary">
              No lugar de <b className="text-text-primary">{current.name}</b>, só neste treino. Sua ficha não muda.
            </p>
          </div>
          <Input label="Buscar outro exercício" type="search" placeholder="Ex.: supino, puxada, agachamento" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search.trim().length < 2 && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">Mesmo músculo ({current.target})</p>}
          <ul className="flex flex-col gap-2">
            {options.map((exercise) => (
              <li key={exercise.id}>
                <button
                  type="button"
                  onClick={() => onPick(exercise)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-2 text-left transition-colors hover:bg-surface-high active:scale-[0.99]"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg">
                    <ExerciseMedia exercise={exercise} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-text-primary">{exercise.name}</p>
                    <p className="text-xs text-text-secondary">{exercise.equipment}</p>
                  </div>
                  <Icon name="chevron_right" className="text-text-secondary" />
                </button>
              </li>
            ))}
            {options.length === 0 && <li className="py-6 text-center text-sm text-text-secondary">Nenhum exercício encontrado.</li>}
          </ul>
          {isUndoable && (
            <button type="button" onClick={() => onPick(null)} className="min-h-11 rounded-full border border-border text-sm font-semibold text-text-primary">
              Voltar para o exercício da ficha
            </button>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
