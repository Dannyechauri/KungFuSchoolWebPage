import { Link } from 'react-router'
import type { ExamReady } from '../students/studentsApi'

/**
 * «Listos para examen»: alumnos con todas las formas obligatorias de su grado al 100 %. Al aprobar,
 * el admin les sube de grado desde su ficha y esas formas pasan a sabidas solas.
 */
export function ExamReadyList({ items, base }: { items: ExamReady[]; base: string }) {
  if (!items.length) return null
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-1 rounded-soft border border-gold/50 bg-gold/15 px-4 pt-3 pb-1" aria-labelledby="exam-ready-title">
      <h2 id="exam-ready-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Listos para examen · {items.length}</h2>
      <ul className="m-0 list-none divide-y divide-ink/10 p-0">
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
    </section>
  )
}
