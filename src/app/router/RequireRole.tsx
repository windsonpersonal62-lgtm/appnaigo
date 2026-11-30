import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { fetchCurrentRole } from '@/lib/supabase/auth'
import { useRole } from '@/app/providers/useRole'
import type { Role } from '@/types/domain'
import { ROUTES } from './routes'

type Check = { status: 'checking' } | { status: 'anonymous' } | { status: 'ok'; role: Role }

/**
 * Guarda de rota: só entra na área do aluno quem é aluno, e na do personal quem é personal. O papel
 * vem do banco (`profiles.role`), não do navegador — antes havia um botão "Trocar papel (mock)" que
 * deixava o aluno abrir as telas do personal (os dados continuavam protegidos pela RLS, mas a tela
 * abria). Sem sessão, volta para o login.
 */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { setRole } = useRole()
  const [check, setCheck] = useState<Check>({ status: 'checking' })

  useEffect(() => {
    let alive = true
    fetchCurrentRole()
      .then((current) => {
        if (!alive) return
        if (!current) return setCheck({ status: 'anonymous' })
        setRole(current)
        setCheck({ status: 'ok', role: current })
      })
      .catch(() => alive && setCheck({ status: 'anonymous' }))
    return () => {
      alive = false
    }
  }, [setRole])

  if (check.status === 'checking') return <LoadingState label="Entrando…" />
  if (check.status === 'anonymous') return <Navigate to={ROUTES.login} replace />
  if (check.role !== role) {
    return <Navigate to={check.role === 'trainer' ? ROUTES.trainer.dashboard : ROUTES.student.home} replace />
  }
  return <>{children}</>
}
