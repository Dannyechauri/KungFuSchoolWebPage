import { useMemo, type ReactNode } from 'react'
import { labEnabled } from './lab'
import { loaderMarkup, loadingDots, type LoaderId } from './motion'

export function Loader({ id, className }: { id: LoaderId; className?: string }) {
  // Dibujo fijo de motion.ts: no lleva ningún dato.
  const markup = useMemo(() => ({ __html: loaderMarkup(id) }), [id])
  return <span className={className} style={{ display: 'block' }} dangerouslySetInnerHTML={markup} />
}

const dots = { __html: loadingDots }
/** El símbolo común de «cargando» que acompaña a todos los dibujos. */
export const LoadingDots = () => <span dangerouslySetInnerHTML={dots} />

/** «Cargando…» dentro de una página. La marca data-loading le dice al velo que aún no puede irse. */
export function Loading({ children, className = '' }: { children: ReactNode; className?: string }) {
  if (!labEnabled) return <p className={className} data-loading>{children}</p>
  return (
    <div className={`${className} grid justify-items-center gap-2 py-4`} data-loading role="status">
      {/* En pequeño, siempre el bagua: es el que se entiende a este tamaño. */}
      <Loader id="bagua" className="size-14" />
      <span>{children}</span>
    </div>
  )
}
