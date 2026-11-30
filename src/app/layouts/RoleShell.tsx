import { Outlet, useNavigate } from 'react-router-dom'
import { BottomNavigation, type NavItem } from '@/components/navigation/BottomNavigation'
import { Sidebar } from '@/components/navigation/Sidebar'
import { TopBar } from '@/components/navigation/TopBar'
import { IconButton } from '@/components/ui/IconButton'
import { ROUTES } from '@/app/router/routes'
import { signOut } from '@/lib/supabase/auth'

type RoleShellProps = {
  navItems: NavItem[]
  sidebarSubtitle: string
}

/** Shell com navegação (Sidebar no desktop, BottomNavigation no mobile) para as áreas Aluno e Personal. */
export function RoleShell({ navItems, sidebarSubtitle }: RoleShellProps) {
  const navigate = useNavigate()

  async function handleSignOut(): Promise<void> {
    if (!window.confirm('Sair da sua conta neste aparelho?')) return
    await signOut()
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar items={navItems} title="WINDSON WOOD" subtitle={sidebarSubtitle} />
      {/*
        A TopBar fica DENTRO do contêiner de rolagem, como `sticky`. Fora dele o
        conteúdo pararia acima da barra e o `backdrop-filter` não teria nada para
        desfocar — o material só existe quando o conteúdo passa por baixo dele.
      */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto pb-28 md:pb-0">
          <TopBar
            title="Windson Wood Personal"
            actions={
              <IconButton
                icon="logout"
                label="Sair"
                onClick={() => void handleSignOut()}
              />
            }
          />
          <Outlet />
        </main>
      </div>
      <BottomNavigation items={navItems} />
    </div>
  )
}
