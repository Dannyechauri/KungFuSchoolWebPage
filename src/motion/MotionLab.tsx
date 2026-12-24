import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigationType } from 'react-router'
import { Sheet } from '../components/Sheet'
import { changeMotion, motionChoice, useMotionChoice } from './lab'
import { Loader } from './Loading'
import { listenTaps, mainPages, sectionLoader, type MotionChoice } from './motion'

type Choices = Omit<MotionChoice, 'minimum'>
const options: { [Key in keyof Choices]: [Choices[Key], string][] } = {
  loader: [['seccion', 'Una por sección'], ['bagua', 'Bagua'], ['abanico', 'Abanico'], ['cinturones', 'Cinturones'], ['pincel', 'Pincel'], ['farol', 'Farol'], ['abaco', 'Ábaco'], ['siluetas', 'Siluetas']],
  change: [['suave', 'Suave'], ['tinta', 'Tinta'], ['biombo', 'Biombo']],
  tap: [['onda', 'Onda'], ['tinta', 'Tinta'], ['sello', 'Sello'], ['hundir', 'Hundir']],
  blocked: [['candado', 'Candado'], ['negar', 'Decir que no'], ['igual', 'Igual que el resto']],
}
const titles: { [Key in keyof Choices]: string } = { loader: 'Al entrar en una sección', change: 'Al aparecer el contenido', tap: 'Al tocar', blocked: 'Al tocar algo que no se puede abrir' }

const replayEvent = 'wushu:repetir-carga'

/**
 * Velo al cambiar de página. Al entrar en una sección del menú, la animación dura al menos lo elegido.
 * En el resto (una ficha, volver atrás…) no se alarga nada: tapa lo justo hasta que hay contenido, y el
 * dibujo solo sale si tarda.
 */
function PageVeil({ target }: { target: RefObject<HTMLElement | null> }) {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const { loader: chosen } = useMotionChoice()
  const loader = chosen === 'seccion' ? sectionLoader(pathname) : chosen
  const veil = useRef<HTMLDivElement>(null)
  const previous = useRef<string | null>(null)
  const [replay, setReplay] = useState(0)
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
    const check = () => {
      const elapsed = performance.now() - start
      const ready = elapsed >= (full ? motionChoice().minimum : 60) && (!main.querySelector('[data-loading]') || elapsed > 8000)
      if (!ready) { frame = requestAnimationFrame(check); return }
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
  }, [pathname, target, replay])

  // Con «key», el dibujo empieza de cero en cada página (el pergamino se escribe otra vez).
  return createPortal(<div ref={veil} className="mo-veil" data-kind={loader} role="status" aria-label="Cargando…"><Loader key={`${pathname}-${replay}`} id={loader} /></div>, document.body)
}

/** Botón flotante y hoja para probar combinaciones de animaciones en la app de verdad. */
export function MotionLab({ target }: { target: RefObject<HTMLElement | null> }) {
  const choice = useMotionChoice()
  const [open, setOpen] = useState(false)
  useEffect(() => listenTaps(document, motionChoice), [])

  return (
    <>
      <PageVeil target={target} />
      {createPortal(
        <button className="fixed top-[calc(env(safe-area-inset-top)+0.8rem)] right-20 z-40 min-h-10 rounded-full bg-gold px-3.5 text-sm font-bold text-[#251915] shadow-lg lg:right-6" type="button" translate="no" onClick={() => setOpen(true)}>Animaciones</button>,
        document.body,
      )}
      {open ? createPortal(
        <div translate="no">
          <Sheet title="Probar animaciones" onClose={() => setOpen(false)}>
            {(Object.keys(titles) as (keyof Choices)[]).map((key) => (
              <div key={key} className="grid gap-1.5" role="group" aria-label={titles[key]}>
                <span className="text-sm font-bold text-ink">{titles[key]}</span>
                <div className="flex flex-wrap gap-1.5">
                  {options[key].map(([value, label]) => (
                    <button key={value} className={`min-h-10 rounded-full border px-3.5 text-sm font-bold ${choice[key] === value ? 'border-red bg-red text-white' : 'border-line bg-white text-ink'}`} type="button" aria-pressed={choice[key] === value} onClick={() => changeMotion({ [key]: value })}>{label}</button>
                  ))}
                </div>
              </div>
            ))}
            <label className="grid gap-1 text-sm font-bold text-ink">
              <span>Cuánto dura como mínimo al entrar en una sección: <span className="tabular-nums">{(choice.minimum / 1000).toLocaleString('es', { minimumFractionDigits: 2 })} s</span></span>
              <input className="h-11 w-full accent-red" type="range" min={300} max={2500} step={50} value={choice.minimum} onChange={(event) => changeMotion({ minimum: Number(event.target.value) })} />
            </label>
            <button className="min-h-12 rounded-full bg-red text-base font-bold text-white" type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event(replayEvent)) }}>Ver la de esta página</button>
            <p className="m-0 text-sm text-muted">Cierra esta hoja y muévete por la app: el cambio ya está puesto.</p>
          </Sheet>
        </div>,
        document.body,
      ) : null}
    </>
  )
}
