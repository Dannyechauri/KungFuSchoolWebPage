import { useMemo, type ReactNode } from 'react'
import { labEnabled, useMotionChoice } from './lab'
import { loaderMarkup, sectionLoader, type LoaderId } from './motion'

export function Loader({ id, className }: { id: LoaderId; className?: string }) {
  // Dibujo fijo de motion.ts: no lleva ningún dato.
  const markup = useMemo(() => ({ __html: loaderMarkup(id) }), [id])
  return <span className={className} style={{ display: 'block' }} dangerouslySetInnerHTML={markup} />
}

/** «Cargando…» dentro de una página. La marca data-loading le dice al velo que aún no puede irse. */
export function Loading({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { loader: chosen } = useMotionChoice()
  const loader = chosen === 'seccion' ? sectionLoader(window.location.pathname) : chosen
  if (!labEnabled) return <p className={className} data-loading>{children}</p>
  return (
    <div className={`${className} grid justify-items-center gap-2 py-4`} data-loading role="status">
      <Loader id={loader === 'siluetas' ? 'bagua' : loader} className="size-16" />
      <span>{children}</span>
    </div>
  )
}
