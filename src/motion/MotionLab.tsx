import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from '../components/Sheet'
import { changeMotion, motionChoice, useMotionChoice } from './lab'
import { replayEvent } from './PageVeil'
import { listenTaps, type MotionChoice } from './motion'

type Choices = Omit<MotionChoice, 'minimum'>
const options: { [Key in keyof Choices]: [Choices[Key], string][] } = {
  loader: [['seccion', 'Una por sección'], ['bagua', 'Bagua'], ['abanico', 'Abanico'], ['cinturones', 'Cinturones'], ['pincel', 'Pincel'], ['farol', 'Farol'], ['abaco', 'Ábaco'], ['siluetas', 'Siluetas']],
  change: [['suave', 'Suave'], ['tinta', 'Tinta'], ['biombo', 'Biombo']],
  tap: [['onda', 'Onda'], ['tinta', 'Tinta'], ['sello', 'Sello'], ['hundir', 'Hundir']],
  blocked: [['candado', 'Candado'], ['negar', 'Decir que no'], ['igual', 'Igual que el resto']],
}
const titles: { [Key in keyof Choices]: string } = { loader: 'Al entrar en una sección', change: 'Al aparecer el contenido', tap: 'Al tocar', blocked: 'Al tocar algo que no se puede abrir' }

/** Botón flotante y hoja para probar combinaciones de animaciones en la app de verdad. */
export function MotionLab() {
  const choice = useMotionChoice()
  const [open, setOpen] = useState(false)
  useEffect(() => listenTaps(document, motionChoice), [])

  return (
    <>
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
