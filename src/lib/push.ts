import { getSupabase } from '@/lib/supabase/client'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

/** Registra o service worker (só em produção: no `vite dev` ele atrapalharia o hot reload). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Service worker falhou', error))
  })
}

/** Aberto como app instalado (tela de início), não como aba do navegador. */
export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'

/** Estado das notificações NESTE aparelho. No iPhone só funcionam com o app instalado (iOS 16.4+). */
export async function pushState(): Promise<PushState> {
  if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

function keyToBytes(base64: string): Uint8Array {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** Pede permissão, assina e salva este aparelho; manda uma notificação de teste. */
export async function enablePush(): Promise<PushState> {
  if (!VAPID) return 'unsupported'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'
  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) as BufferSource }))
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error } = await getSupabase()
    .from('push_subscriptions')
    .upsert({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' })
  if (error) throw error
  void getSupabase().functions.invoke('notify', { body: { type: 'test' } })
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await getSupabase().from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
  return 'off'
}

/**
 * Avisa o outro lado (fire-and-forget: notificação nunca pode travar nem falhar a ação principal).
 * A função `notify` confere que quem chama tem direito sobre o objeto.
 */
export function notify(
  event:
    | { type: 'message'; message_id: string }
    | { type: 'plan_published'; student_id: string }
    | { type: 'nutrition_updated'; student_id: string },
): void {
  try {
    void getSupabase()
      .functions.invoke('notify', { body: event })
      .catch(() => {})
  } catch {
    // Cliente sem `functions` (testes) ou offline: a ação principal já deu certo, segue.
  }
}
