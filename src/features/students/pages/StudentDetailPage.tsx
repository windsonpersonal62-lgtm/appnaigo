import { WeeklySetsByGroup } from '@/features/workouts/components/WeeklySetsByGroup'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  buildNewAssessmentPath,
  buildStudentAnamnesisListPath,
  buildStudentNutritionPath,
  buildStudentAssessmentsPath,
  buildWorkoutBuilderPath,
  SESSION_HIGHLIGHT_PARAM,
} from '@/app/router/routes'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Icon } from '@/components/ui/Icon'
import { StudentAdherenceCard } from '@/features/workouts/components/StudentAdherenceCard'
import { WeeklyVolumeChart } from '@/features/workouts/components/WeeklyVolumeChart'
import { useAuthUser } from '@/lib/supabase/useAuthUser'
import { studentRepository } from '../repositories/studentRepository'
import type { Student } from '@/types/domain'

type LoadState = 'loading' | 'error' | 'ready'

export function StudentDetailPage() {
  const { studentId } = useParams<{ studentId: string }>()
  /*
   * `?sessao=<workoutLogId>` abre aquela execução já expandida na aderência. É o destino do link
   * de contexto da conversa: a mensagem do aluno guarda a EXECUÇÃO em `context_id` (CHAT-4), e o
   * personal cai na sessão exata que gerou a dúvida em vez de procurá-la na lista.
   */
  const [searchParams] = useSearchParams()
  const highlightSessionId = searchParams.get(SESSION_HIGHLIGHT_PARAM)
  const [student, setStudent] = useState<Student | null>(null)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const { status: authStatus } = useAuthUser()

  useEffect(() => {
    if (!studentId || authStatus !== 'authenticated') return
    let cancelled = false
    setLoadState('loading')

    studentRepository
      .findById(studentId)
      .then((result) => {
        if (cancelled) return
        setStudent(result)
        setLoadState(result ? 'ready' : 'error')
      })
      .catch(() => {
        if (!cancelled) setLoadState('error')
      })

    return () => {
      cancelled = true
    }
  }, [studentId, authStatus])

  if (!studentId) {
    return <ErrorState title="Aluno não informado" description="Volte para a lista de alunos." />
  }

  if (authStatus === 'unauthenticated') {
    return (
      <ErrorState
        title="Sessão expirada"
        description="Faça login novamente para ver este aluno."
      />
    )
  }

  return (
    <div className="mx-auto max-w-container-max px-margin-mobile py-8 md:px-margin-desktop">
      {(authStatus === 'loading' || loadState === 'loading') && (
        <LoadingState label="Carregando aluno…" />
      )}
      {authStatus === 'authenticated' && loadState === 'error' && (
        <ErrorState title="Aluno não encontrado" description="Verifique se o link está correto." />
      )}
      {authStatus === 'authenticated' && loadState === 'ready' && student && (
        <>
          <PageHeader eyebrow="Perfil do aluno" title={student.name} description={student.email} />

          {/*
            Aderência antes dos atalhos de prescrição: o personal abre o aluno para decidir o
            próximo treino, e essa decisão depende do que ele de fato fez — não do que foi pedido.
          */}
          <StudentAdherenceCard
            studentId={student.id}
            studentName={student.name}
            highlightSessionId={highlightSessionId}
          />
          <div className="mb-4 flex flex-col gap-4">
            <WeeklySetsByGroup studentId={student.id} />
            <WeeklyVolumeChart studentId={student.id} />
          </div>

          {/* Ações do aluno: treino em destaque, o resto em grade de atalhos com ícone. */}
          <Link
            to={buildWorkoutBuilderPath(student.id)}
            className="cta-gradient mb-3 flex h-14 items-center justify-center gap-2 rounded-full text-base font-semibold text-action-primary-foreground active:scale-[0.98]"
          >
            <Icon name="fitness_center" />
            Montar treino
          </Link>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                [buildStudentNutritionPath(student.id), 'restaurant', 'Plano alimentar'],
                [buildStudentAnamnesisListPath(student.id), 'assignment', 'Anamnese'],
                [buildNewAssessmentPath(student.id), 'add_chart', 'Nova avaliação física'],
                [buildStudentAssessmentsPath(student.id), 'history', 'Histórico de avaliações'],
              ] as const
            ).map(([to, icon, label]) => (
              <Link
                key={label}
                to={to}
                className="flex min-h-20 flex-col items-start justify-between gap-2 rounded-2xl border border-border bg-surface p-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-high active:scale-[0.98]"
              >
                <Icon name={icon} className="text-[24px] text-action-primary" />
                {label}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
