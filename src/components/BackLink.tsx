import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'

/**
 * Volver un paso atrás: en el ordenador, un enlace arriba; en el móvil, «‹ Atrás» flotante abajo
 * a la derecha (cerca del pulgar), como en el detalle de una clase. Si se llegó desde dentro de la
 * app, vuelve atrás en el historial (y recupera la posición en la lista); si se abrió el enlace
 * directamente, va a `to`.
 */
export function BackLink({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate()
  const goBack = (event: MouseEvent<HTMLAnchorElement>) => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) {
      event.preventDefault()
      void navigate(-1)
    }
  }
  return (
    <>
      <Link className="justify-self-start text-sm font-bold text-red-dark underline max-lg:hidden" to={to} onClick={goBack}>← {label}</Link>
      <Link className="fixed right-4 bottom-[calc(var(--app-nav-h,4.5rem)+1rem)] z-20 flex min-h-12 items-center gap-1.5 rounded-full bg-sidebar pr-5 pl-3.5 font-bold text-cream no-underline shadow-lg shadow-ink/30 lg:hidden" to={to} onClick={goBack}>
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        Atrás
      </Link>
    </>
  )
}
