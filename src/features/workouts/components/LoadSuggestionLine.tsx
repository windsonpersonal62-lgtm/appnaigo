import { useAsyncData } from '@/hooks/useAsyncData'
import { useAuthUser } from '@/lib/supabase/useAuthUser'
import { Icon } from '@/components/ui/Icon'
import type { CurrentPhase } from '../domain/periodization'
import { suggestLoad } from '../domain/progression'
import { workoutLogRepository } from '../repositories/workoutLogRepository'

/**
 * "Suba para 42,5 kg" — sugestão de carga do dia pela progressão dupla, com base nas séries do
 * ÚLTIMO treino deste exercício (excluindo o de hoje) e na fase da periodização.
 */
export function LoadSuggestionLine({
  exerciseId,
  prescribedReps,
  equipment,
  bodyPart,
  phase,
  currentLogId,
}: {
  exerciseId: string
  prescribedReps: string
  equipment: string
  bodyPart: string
  phase: CurrentPhase | null
  currentLogId?: string
}) {
  const { userId } = useAuthUser()
  const { data } = useAsyncData(async () => {
    if (!userId) return null
    const sets = await workoutLogRepository.listExerciseSets(userId, exerciseId, 2)
    const previous = sets.filter((s) => s.workoutLogId !== currentLogId)
    const lastLogId = previous[0]?.workoutLogId
    return suggestLoad({
      lastSessionSets: previous.filter((s) => s.workoutLogId === lastLogId),
      prescribedReps: phase?.week.reps ?? prescribedReps,
      equipment,
      bodyPart,
      intensity: phase?.week.intensity,
      isDeload: phase?.isDeload,
    })
  }, [userId, exerciseId, currentLogId, phase?.weekNumber])

  if (!data || data.kind === 'first') return null
  const icon = data.kind === 'increase' ? 'trending_up' : data.kind === 'decrease' ? 'trending_down' : data.kind === 'deload' ? 'spa' : 'trending_flat'
  return (
    <p className={`mt-1 flex items-start gap-1.5 text-sm ${data.kind === 'increase' ? 'font-semibold text-success' : 'text-text-secondary'}`}>
      <Icon name={icon} className="mt-px shrink-0 text-[18px]" />
      <span>{data.message}</span>
    </p>
  )
}
