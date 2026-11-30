import { useState } from 'react'
import { Link } from 'react-router-dom'
import { buildStudentDetailPath } from '@/app/router/routes'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Avatar } from '@astryxdesign/core/Avatar'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useAuthUser } from '@/lib/supabase/useAuthUser'
import { InviteStudentForm } from '../components/InviteStudentForm'
import { studentRepository } from '../repositories/studentRepository'

/**
 * Sem sessão, a RLS de `students` devolve lista vazia — sem essa guarda, a tela mostrava
 * "Nenhum aluno cadastrado" pra quem simplesmente não estava logado, indistinguível de um
 * personal com zero alunos de verdade. Só busca quando `authStatus` é `authenticated`.
 */
export function StudentsListPage() {
  const { status: authStatus } = useAuthUser()
  const [isInviteOpen, setInviteOpen] = useState(false)
  // Incrementado após um convite bem-sucedido para o `useAsyncData` abaixo refazer o `findAll()`
  // sem precisar de uma dependência real de cache (ver comentário do hook).
  const [refreshKey, setRefreshKey] = useState(0)
  const { status, data: students, errorMessage } = useAsyncData(
    () => (authStatus === 'authenticated' ? studentRepository.findAll() : Promise.resolve([])),
    [authStatus, refreshKey],
  )
  const { data: pendingIds } = useAsyncData(
    () => (authStatus === 'authenticated' ? studentRepository.pendingInviteIds().catch((): string[] => []) : Promise.resolve([] as string[])),
    [authStatus, refreshKey],
  )
  const [inviteBusy, setInviteBusy] = useState<string | null>(null)
  const [inviteNotice, setInviteNotice] = useState<string | null>(null)

  async function handleInvite(action: 'resend' | 'cancel', studentId: string, name: string) {
    if (action === 'cancel' && !window.confirm(`Cancelar o convite de ${name}? A conta, que nunca foi usada, é apagada.`)) return
    setInviteBusy(studentId)
    setInviteNotice(null)
    try {
      if (action === 'resend') await studentRepository.resendInvite(studentId)
      else await studentRepository.cancelInvite(studentId)
      setInviteNotice(action === 'resend' ? `Novo link enviado para ${name}.` : `Convite de ${name} cancelado.`)
      if (action === 'cancel') setRefreshKey((key) => key + 1)
    } catch (error) {
      setInviteNotice(error instanceof Error ? error.message : 'Não foi possível concluir.')
    } finally {
      setInviteBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-container-max px-margin-mobile py-8 md:px-margin-desktop">
      <PageHeader
        title="Meus Alunos"
        description="Todos os alunos vinculados a você."
        actions={
          authStatus === 'authenticated' && (
            <Button variant="secondary" onClick={() => setInviteOpen((open) => !open)}>
              <Icon name={isInviteOpen ? 'close' : 'person_add'} />
              {isInviteOpen ? 'Cancelar' : 'Adicionar aluno'}
            </Button>
          )
        }
      />

      {authStatus === 'authenticated' && isInviteOpen && (
        <div className="mb-8">
          <InviteStudentForm
            onInvited={() => {
              setInviteOpen(false)
              setRefreshKey((key) => key + 1)
            }}
          />
        </div>
      )}

      {authStatus === 'unauthenticated' && (
        <ErrorState
          title="Sessão expirada"
          description="Faça login novamente para ver seus alunos."
        />
      )}

      {authStatus !== 'unauthenticated' && (authStatus === 'loading' || status === 'loading') && (
        <LoadingState label="Carregando alunos…" />
      )}

      {authStatus === 'authenticated' && status === 'error' && (
        <ErrorState
          title="Não foi possível carregar os alunos"
          description={errorMessage ?? 'Verifique sua conexão e tente novamente.'}
        />
      )}

      {authStatus === 'authenticated' && status === 'ready' && students?.length === 0 && (
        <EmptyState
          title="Nenhum aluno cadastrado"
          description="Seus alunos aparecerão aqui assim que forem vinculados a você."
        />
      )}

      {authStatus === 'authenticated' && status === 'ready' && students && students.length > 0 && (
        <Card className="px-4">
          {inviteNotice && <p role="status" className="pt-4 text-sm text-action-primary">{inviteNotice}</p>}
          <p className="pt-4 text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">
            {students.length} {students.length === 1 ? 'aluno' : 'alunos'}
          </p>
          <ul className="divide-y divide-border">
            {students.map((student) => (
              <li key={student.id}>
                <Link
                  to={buildStudentDetailPath(student.id)}
                  className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:text-action-primary"
                >
                  <Avatar name={student.name} src={student.avatarUrl} size={48} tooltip={false} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-text-primary">{student.name}</p>
                    <p className="truncate text-sm text-text-secondary">{student.email}</p>
                  </div>
                  <Icon name="chevron_right" className="shrink-0 text-text-secondary" />
                </Link>
                {pendingIds?.includes(student.id) && (
                  <div className="-mt-1 flex flex-wrap items-center gap-2 pb-3 pl-[60px]">
                    <Badge tone="warning">Convite pendente</Badge>
                    <button type="button" disabled={inviteBusy === student.id} onClick={() => void handleInvite('resend', student.id, student.name)} className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold text-text-primary active:scale-95 disabled:opacity-50">
                      Reenviar convite
                    </button>
                    <button type="button" disabled={inviteBusy === student.id} onClick={() => void handleInvite('cancel', student.id, student.name)} className="min-h-9 rounded-full px-3 text-xs font-semibold text-error active:scale-95 disabled:opacity-50">
                      Cancelar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
