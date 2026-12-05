import { Link } from 'react-router'

/**
 * Volver un paso atrás: en el ordenador, un enlace arriba; en el móvil, «‹ Atrás» flotante abajo
 * a la derecha (cerca del pulgar), como en el detalle de una clase.
 */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <>
      <Link className="justify-self-start text-sm font-bold text-red-dark underline max-lg:hidden" to={to}>← {label}</Link>
      <Link className="fixed right-4 bottom-[calc(var(--app-nav-h,4.5rem)+1rem)] z-20 flex min-h-12 items-center gap-1.5 rounded-full bg-sidebar pr-5 pl-3.5 font-bold text-cream no-underline shadow-lg shadow-ink/30 lg:hidden" to={to}>
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        Atrás
      </Link>
    </>
  )
}
