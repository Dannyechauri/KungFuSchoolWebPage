import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigationType } from 'react-router'
import { connectionLostSince } from '../api/connection'
import { motionChoice, useMotionChoice } from './lab'
import { Loader, LoadingDots } from './Loading'
import { mainPages, sectionLoader } from './motion'
import { slowAfterMs } from './waiting'
import { WaitNotice } from './WaitNotice'

/** Lo lanza el probador para repetir la carga de la página en la que se está. */
export const replayEvent = 'wushu:repetir-carga'

/**
 * Velo al cambiar de página. Al entrar en una sección del menú, la animación dura al menos lo elegido.
 * En el resto (una ficha, volver atrás…) no se alarga nada: tapa lo justo hasta que hay contenido, y el
 * dibujo solo sale si tarda. Si no hay conexión, se queda puesto con el aviso hasta que se pueda seguir.
 */
export function PageVeil({ target, onRetry }: { target: RefObject<HTMLElement | null>; onRetry: () => void }) {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const { loader: chosen } = useMotionChoice()
  const loader = chosen === 'seccion' ? sectionLoader(pathname) : chosen
  const veil = useRef<HTMLDivElement>(null)
  const previous = useRef<string | null>(null)
  const [replay, setReplay] = useState(0)
  // Si la espera se alarga: «slow» lo avisa; «down», no hay conexión y se ofrece reintentar.
  const [wait, setWait] = useState<'slow' | 'down' | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const again = () => setReplay((count) => count + 1)
    window.addEventListener(replayEvent, again)
    return () => window.removeEventListener(replayEvent, again)
  }, [])

  useLayoutEffect(() => {
    const main = target.current
    const layer = veil.current
    if (!main || !layer) return
    const from = previous.current
    previous.current = pathname
    // Primera apertura, repetición desde el probador o entrar en una sección: entera. Volver atrás, no.
    const full = from === null || from === pathname || (mainPages.includes(pathname) && navigation !== 'POP')
    // En el ordenador, elegir a un alumno solo cambia la ficha de al lado: la lista no se tapa.
    const section = (path: string) => /^\/(gestion\/)?alumnos/u.exec(path)?.[0]
    if (!full && window.innerWidth >= 1024 && from && section(from) && section(from) === section(pathname)) return
    const box = main.getBoundingClientRect()
    const top = Math.max(0, box.top)
    Object.assign(layer.style, { display: '', left: `${box.left}px`, top: `${top}px`, width: `${box.width}px`, height: `${window.innerHeight - top}px` })
    delete layer.dataset.out
    layer.dataset.quick = String(!full)
    const start = performance.now()
    let frame = 0
    let timer = 0
    let told: 'slow' | null = null
    setWait(null)
    const check = () => {
      const elapsed = performance.now() - start
      const loading = main.querySelector('[data-loading]') !== null
      const settled = elapsed >= (full ? motionChoice().minimum : 60) && !loading
      if (settled && connectionLostSince(start)) { setWait('down'); return }
      if (!settled) {
        if (elapsed > slowAfterMs && !told) { told = 'slow'; setWait('slow') }
        frame = requestAnimationFrame(check)
        return
      }
      setWait(null)
      layer.dataset.out = ''
      const name = `mo-change-${motionChoice().change}`
      for (const child of main.children) {
        child.classList.add(name)
        child.addEventListener('animationend', () => child.classList.remove(name), { once: true })
      }
      timer = window.setTimeout(() => { layer.style.display = 'none' }, 240)
    }
    frame = requestAnimationFrame(check)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer) }
    // El tipo de navegación cambia a la vez que la página: no hace falta volver a lanzarlo por él.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, target, replay, attempt])

  // Con «key», el dibujo empieza de cero en cada página (el pergamino se escribe otra vez).
  return createPortal(
    <div ref={veil} className="mo-veil" data-kind={loader} data-wait={wait ?? undefined}>
      <Loader key={`${pathname}-${replay}`} id={loader} className="mo-drawing" />
      <LoadingDots />
      {wait ? <WaitNotice state={wait} onRetry={() => { onRetry(); setAttempt((count) => count + 1) }} /> : null}
    </div>,
    document.body,
  )
}
