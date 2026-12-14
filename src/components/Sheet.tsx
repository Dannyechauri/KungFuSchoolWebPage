import { useEffect, useId, type ReactNode } from 'react'

/** Hoja que sube desde abajo en el móvil y ventana centrada en el ordenador. Se cierra tocando fuera, con ✕ o con Escape. */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 grid items-end bg-ink/55 lg:place-items-center lg:p-4" role="presentation" onClick={onClose}>
      <div className="grid max-h-[88dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto] rounded-t-panel bg-paper shadow-xl lg:max-w-xl lg:rounded-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(event) => event.stopPropagation()}>
        <div className="grid gap-2 p-4 pb-2">
          <span className="mx-auto block h-1.5 w-11 rounded-full bg-line lg:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="m-0 text-xl font-bold text-ink">{title}</h2>
            <button className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5" type="button" onClick={onClose} aria-label="Cerrar">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        <div className="grid content-start gap-3 overflow-y-auto px-4 pb-3">{children}</div>
        {footer ? <div className="grid gap-2 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div> : null}
      </div>
    </div>
  )
}
