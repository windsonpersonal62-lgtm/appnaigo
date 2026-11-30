import { useEffect, useState } from 'react'
import { Icon } from '@/components/ui/Icon'

export interface RestState {
  endsAt: number
  totalSeconds: number
  label: string
}

/** Bipe curto no fim do descanso (WebAudio funciona no iPhone, `vibrate` não). */
function beep(): void {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.25, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.6)
    navigator.vibrate?.([200, 100, 200])
  } catch {
    // Sem áudio (aba em segundo plano, permissão): o aviso visual continua.
  }
}

function format(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * Cronômetro de descanso entre séries. Começa sozinho quando o aluno marca uma série como feita,
 * com o descanso prescrito pelo personal. Conta pelo relógio (`endsAt`), não por ticks — trocar de
 * app e voltar não atrasa a contagem.
 */
export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (next: RestState | null) => void }) {
  const [now, setNow] = useState(() => Date.now())
  const remaining = rest ? (rest.endsAt - now) / 1000 : 0
  const finished = rest !== null && remaining <= 0

  useEffect(() => {
    if (!rest) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [rest])

  useEffect(() => {
    if (finished) beep()
  }, [finished])

  if (!rest) return null
  const progress = Math.min(1, Math.max(0, 1 - remaining / rest.totalSeconds))

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-label={finished ? 'Descanso terminado' : `Descanso: ${format(remaining)}`}
      className="glass-chrome fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.25rem)] z-40 overflow-hidden rounded-2xl shadow-glass-lg ring-1 ring-white/10 md:bottom-6 md:left-auto md:right-6 md:w-96"
    >
      <div className="absolute inset-y-0 left-0 bg-action-primary/15 transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
      <div className="relative flex items-center gap-3 px-4 py-3">
        <Icon name={finished ? 'notifications_active' : 'timer'} className="text-[22px] text-action-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-text-secondary">{finished ? 'Bora para a próxima série!' : `Descanso · ${rest.label}`}</p>
          <p className="font-display text-2xl font-bold tabular-nums text-text-primary">{finished ? '0:00' : format(remaining)}</p>
        </div>
        {!finished && (
          <button
            type="button"
            onClick={() => onChange({ ...rest, endsAt: rest.endsAt + 15000, totalSeconds: rest.totalSeconds + 15 })}
            className="h-11 rounded-full border border-border px-3 text-sm font-semibold text-text-primary active:scale-95"
          >
            +15s
          </button>
        )}
        <button
          type="button"
          onClick={() => onChange(null)}
          className="cta-gradient h-11 rounded-full px-4 text-sm font-semibold text-action-primary-foreground active:scale-95"
        >
          {finished ? 'OK' : 'Pular'}
        </button>
      </div>
    </div>
  )
}
