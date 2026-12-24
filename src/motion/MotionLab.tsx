import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { Sheet } from '../components/Sheet'
import { changeMotion, motionChoice, useMotionChoice } from './lab'
import { Loader } from './Loading'
import { listenTaps, sectionLoader, type MotionChoice } from './motion'

const options: { [Key in keyof MotionChoice]: [MotionChoice[Key], string][] } = {
  loader: [['seccion', 'Una por sección'], ['bagua', 'Bagua'], ['abanico', 'Abanico'], ['cinturones', 'Cinturones'], ['pincel', 'Pincel'], ['farol', 'Farol'], ['abaco', 'Ábaco'], ['siluetas', 'Siluetas']],
  minimum: [[400, '0,4 s'], [800, '0,8 s'], [1200, '1,2 s'], [1800, '1,8 s']],
  change: [['suave', 'Suave'], ['tinta', 'Tinta'], ['biombo', 'Biombo']],
  tap: [['onda', 'Onda'], ['tinta', 'Tinta'], ['sello', 'Sello'], ['hundir', 'Hundir']],
  blocked: [['candado', 'Candado'], ['negar', 'Decir que no'], ['igual', 'Igual que el resto']],
}
const titles: { [Key in keyof MotionChoice]: string } = { loader: 'Al cambiar de página', minimum: 'Cuánto dura como mínimo', change: 'Al aparecer el contenido', tap: 'Al tocar', blocked: 'Al tocar algo que no se puede abrir' }

/** Velo con la animación al entrar en una página: dura el mínimo elegido y hasta que no quede nada cargando. */
function PageVeil({ target }: { target: RefObject<HTMLElement | null> }) {
  const { pathname } = useLocation()
  const { loader: chosen } = useMotionChoice()
  const loader = chosen === 'seccion' ? sectionLoader(pathname) : chosen
  const veil = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const main = target.current
    const layer = veil.current
    if (!main || !layer) return
    const box = main.getBoundingClientRect()
    const top = Math.max(0, box.top)
    Object.assign(layer.style, { display: '', left: `${box.left}px`, top: `${top}px`, width: `${box.width}px`, height: `${window.innerHeight - top}px` })
    delete layer.dataset.out
    const start = performance.now()
    let frame = 0
    let timer = 0
    const check = () => {
      const elapsed = performance.now() - start
      const ready = elapsed >= motionChoice().minimum && (!main.querySelector('[data-loading]') || elapsed > 8000)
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
  }, [pathname, target])

  return createPortal(<div ref={veil} className="mo-veil" data-kind={loader} role="status" aria-label="Cargando…"><Loader id={loader} /></div>, document.body)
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
            {(Object.keys(titles) as (keyof MotionChoice)[]).map((key) => (
              <div key={key} className="grid gap-1.5" role="group" aria-label={titles[key]}>
                <span className="text-sm font-bold text-ink">{titles[key]}</span>
                <div className="flex flex-wrap gap-1.5">
                  {options[key].map(([value, label]) => (
                    <button key={value} className={`min-h-10 rounded-full border px-3.5 text-sm font-bold ${choice[key] === value ? 'border-red bg-red text-white' : 'border-line bg-white text-ink'}`} type="button" aria-pressed={choice[key] === value} onClick={() => changeMotion({ [key]: value })}>{label}</button>
                  ))}
                </div>
              </div>
            ))}
            <p className="m-0 text-sm text-muted">Cierra esta hoja y muévete por la app: el cambio ya está puesto.</p>
          </Sheet>
        </div>,
        document.body,
      ) : null}
    </>
  )
}
