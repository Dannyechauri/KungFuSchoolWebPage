import { useState } from 'react'
import { Link } from 'react-router'
import type { ExamReady } from '../students/studentsApi'
import { FOLD_FROM } from './ElectiveRequestsList'

/**
 * «Listos para examen»: alumnos con todas las formas obligatorias de su grado al 100 %. Al aprobar,
 * el admin les sube de grado desde su ficha y esas formas pasan a sabidas solas.
 * Con pocos se ve abierto; a partir de FOLD_FROM, plegado en una línea para no ocupar media pantalla.
 */
export function ExamReadyList({ items, base }: { items: ExamReady[]; base: string }) {
  const [open, setOpen] = useState(false)
  if (!items.length) return null
  const expanded = items.length < FOLD_FROM || open
  const firstNames = items.slice(0, 2).map((item) => item.alumno.split(/\s+/u)[0]).join(', ')
  const preview = items.length > 2 ? `${firstNames} y ${items.length - 2} más` : firstNames

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] rounded-soft border border-gold/50 bg-gold/15 px-4" aria-labelledby="exam-ready-title">
      {items.length < FOLD_FROM ? (
        <h2 id="exam-ready-title" className="m-0 pt-3 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Listos para examen · {items.length}</h2>
      ) : (
        <button className="flex min-h-12 items-center gap-3 py-2 text-left" type="button" aria-expanded={expanded} onClick={() => setOpen((value) => !value)}>
          <span className="min-w-0 flex-1">
            <h2 id="exam-ready-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Listos para examen · {items.length}</h2>
            {!expanded ? <small className="block truncate text-xs text-muted">{preview}</small> : null}
          </span>
          <span className={`text-xl leading-none text-muted transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
        </button>
      )}
      {expanded ? (
        <ul className="m-0 list-none divide-y divide-ink/10 p-0 pb-1">
          {items.map((item) => (
            <li key={item.id_alumno}>
              <Link className="flex min-h-12 items-center gap-3 py-2 text-ink no-underline" to={`${base}/${item.id_alumno}`}>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{item.alumno}</strong>
                  <small className="block truncate text-xs text-muted">Para {item.grado_siguiente} · {item.formas} {item.formas === 1 ? 'forma lista' : 'formas listas'}</small>
                </span>
                <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
