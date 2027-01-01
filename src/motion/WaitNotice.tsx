import { useEffect, useRef } from 'react'
import { apiRequest, ApiRequestError } from '../api/client'

/** Cada cuánto se prueba solo si ha vuelto la conexión. */
const retryEveryMs = 6_000

/**
 * Lo que se dice bajo la animación cuando la espera se alarga: primero que tarda; si no hay conexión,
 * que no se puede conectar, con un botón para reintentar. También prueba solo cada pocos segundos.
 */
export function WaitNotice({ state, onRetry }: { state: 'slow' | 'down'; onRetry: () => void }) {
  const retry = useRef(onRetry)
  useEffect(() => { retry.current = onRetry }, [onRetry])
  useEffect(() => {
    if (state !== 'down') return
    let active = true
    const check = () => {
      if (navigator.onLine === false) return
      apiRequest('/api/auth/me')
        .then(() => true, (error: unknown) => error instanceof ApiRequestError && error.status > 0 && error.status < 500)
        .then((answered) => { if (active && answered) retry.current() })
    }
    const timer = window.setInterval(check, retryEveryMs)
    window.addEventListener('online', check)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('online', check) }
  }, [state])

  if (state === 'slow') return <p className="m-0 text-center text-sm font-semibold text-muted" role="status">Está tardando más de lo normal…</p>
  return (
    <div className="grid max-w-xs justify-items-center gap-2 text-center" role="alert">
      <strong className="text-lg text-ink">No podemos conectar</strong>
      <span className="text-sm text-muted">Comprueba la cobertura o el wifi. En cuanto vuelva la conexión, seguimos solos.</span>
      <button className="mt-1 min-h-11 rounded-full bg-red px-6 text-sm font-bold text-white" type="button" onClick={onRetry}>Volver a intentar</button>
    </div>
  )
}
