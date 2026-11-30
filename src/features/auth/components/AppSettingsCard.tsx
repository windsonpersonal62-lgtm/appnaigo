import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { disablePush, enablePush, isIOS, isStandalone, pushState, type PushState } from '@/lib/push'

/**
 * "Instalar o app" + "Notificações" na tela Conta. No iPhone a notificação só existe com o app na
 * tela de início (regra da Apple, iOS 16.4+), então lá o passo 1 é instalar.
 */
export function AppSettingsCard() {
  const [state, setState] = useState<PushState | 'loading'>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [installEvent, setInstallEvent] = useState<(Event & { prompt: () => Promise<void> }) | null>(null)
  const installed = isStandalone()

  useEffect(() => {
    void pushState().then(setState)
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as Event & { prompt: () => Promise<void> })
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      setState(state === 'on' ? await disablePush() : await enablePush())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ativar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card tone="surface" className="flex flex-col gap-4 rounded-xl p-4">
      {!installed && (
        <div className="flex gap-3">
          <Icon name="install_mobile" className="mt-0.5 shrink-0 text-[24px] text-action-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-text-primary">Instale o app no celular</p>
            {installEvent ? (
              <button
                type="button"
                onClick={() => void installEvent.prompt()}
                className="cta-gradient mt-2 h-11 rounded-full px-5 text-sm font-semibold text-action-primary-foreground"
              >
                Instalar agora
              </button>
            ) : isIOS() ? (
              <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                No Safari, toque em <b className="text-text-primary">Compartilhar</b>{' '}
                <Icon name="ios_share" className="align-[-3px] text-[18px]" /> e depois em{' '}
                <b className="text-text-primary">Adicionar à Tela de Início</b>. O app abre em tela cheia, como um aplicativo.
              </p>
            ) : (
              <p className="mt-1 text-sm text-text-secondary">
                No menu do navegador, toque em <b className="text-text-primary">Instalar app</b>.
              </p>
            )}
          </div>
        </div>
      )}

      <div className={`flex gap-3 ${installed ? '' : 'border-t border-border pt-4'}`}>
        <Icon name="notifications" className="mt-0.5 shrink-0 text-[24px] text-action-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text-primary">Notificações</p>
          <p className="mt-1 text-sm text-text-secondary">
            {state === 'loading' && '…'}
            {state === 'on' && 'Ativadas neste aparelho: mensagens novas e treinos publicados.'}
            {state === 'off' && 'Receba um aviso quando chegar mensagem ou treino novo.'}
            {state === 'needs-install' && 'No iPhone, as notificações funcionam com o app instalado na tela de início (passo acima).'}
            {state === 'denied' && 'Bloqueadas. Libere nos ajustes do celular: Notificações → Windson Wood.'}
            {state === 'unsupported' && 'Este navegador não suporta notificações.'}
          </p>
          {(state === 'on' || state === 'off') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void toggle()}
              className={`mt-2 h-11 rounded-full px-5 text-sm font-semibold disabled:opacity-50 ${
                state === 'on' ? 'border border-border text-text-primary' : 'cta-gradient text-action-primary-foreground'
              }`}
            >
              {busy ? 'Aguarde…' : state === 'on' ? 'Desativar' : 'Ativar notificações'}
            </button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm text-error">
              {error}
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
