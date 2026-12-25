import { useEffect, useState } from 'react'
import { Loader, LoadingDots } from './Loading'
import { slowAfterMs } from './waiting'
import { WaitNotice } from './WaitNotice'

/** Pantalla al abrir la app, mientras se comprueba la sesión, y si no se puede conectar. */
export function OpeningScreen({ lost, onRetry }: { lost: boolean; onRetry: () => void }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), slowAfterMs)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <main className="grid min-h-(--app-height) place-content-center justify-items-center gap-4 p-6" data-wait={lost ? 'down' : undefined} aria-busy={!lost}>
      <Loader id="bagua" className="size-46" />
      <LoadingDots />
      <span className="sr-only">Cargando…</span>
      {lost || slow ? <WaitNotice state={lost ? 'down' : 'slow'} onRetry={onRetry} /> : null}
    </main>
  )
}
