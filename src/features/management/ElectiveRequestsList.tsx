import { useState } from 'react'
import { Link } from 'react-router'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { approveElective, formatRequestDay, notifyNoticesChanged, removeElective, type PendingElectiveRequest } from '../students/electivesApi'

/**
 * «Peticiones de optativas»: optativas que los alumnos han pedido para cinturones ya superados. El
 * admin las acepta (la forma queda como sabida) o las rechaza (el hueco queda libre, sin aviso).
 */
export function ElectiveRequestsList({ items, base, onChanged }: { items: PendingElectiveRequest[]; base: string; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  if (!items.length && !notice) return null

  async function decide(item: PendingElectiveRequest, accept: boolean) {
    const id = `${item.studentId}-${item.formId}`
    setBusy(id)
    setError(null)
    try {
      if (accept) await approveElective(String(item.studentId), item.formId)
      else await removeElective(String(item.studentId), item.formId)
      setNotice(accept ? `${item.form} aceptada para ${item.student}.` : `Petición de ${item.student} rechazada: el hueco queda libre.`)
      notifyNoticesChanged()
      onChanged()
    } catch (decideError) {
      setError(calendarErrorMessage(decideError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-1 rounded-soft border border-line bg-paper px-4 py-3" aria-labelledby="elective-requests-title">
      <h2 id="elective-requests-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Peticiones de optativas{items.length ? ` · ${items.length}` : ''}</h2>
      {notice ? <p className="m-0 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      <ul className="m-0 list-none divide-y divide-line p-0">
        {items.map((item) => {
          const id = `${item.studentId}-${item.formId}`
          return (
            <li key={id} className="flex flex-wrap items-center gap-2 py-2">
              <Link className="min-w-0 flex-1 text-ink no-underline" to={`${base}/${item.studentId}`}>
                <strong className="block truncate text-sm">{item.student}</strong>
                <small className="block text-xs text-muted">{item.grade} · {item.form} ({item.style}) · {formatRequestDay(item.requestedOn)}</small>
              </Link>
              <span className="flex gap-1.5">
                <button className="min-h-9 rounded-full bg-red px-3 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={busy !== null} aria-label={`Aceptar ${item.form} para ${item.student}`} onClick={() => void decide(item, true)}>Aceptar</button>
                <button className="min-h-9 rounded-full border border-line bg-white px-3 text-xs font-bold text-muted disabled:opacity-50" type="button" disabled={busy !== null} aria-label={`Rechazar ${item.form} de ${item.student}`} onClick={() => void decide(item, false)}>Rechazar</button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
