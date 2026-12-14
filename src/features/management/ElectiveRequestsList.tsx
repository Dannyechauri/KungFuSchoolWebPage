import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmChoice } from '../../components/ConfirmChoice'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { approveElective, formatRequestDay, notifyNoticesChanged, removeElective, type PendingElectiveRequest } from '../students/electivesApi'

/** A partir de cuántos avisos el recuadro sale plegado en una línea (norma para las listas de avisos). */
export const FOLD_FROM = 3

/**
 * «Peticiones de optativas»: optativas que los alumnos han pedido para cinturones ya superados. El
 * admin las acepta (la forma queda como sabida) o las rechaza (el hueco queda libre, sin aviso),
 * siempre confirmando antes, porque un toque por error cambiaría su currículum.
 */
export function ElectiveRequestsList({ items, base, onChanged }: { items: PendingElectiveRequest[]; base: string; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{ id: string; accept: boolean } | null>(null)
  const [open, setOpen] = useState(false)
  if (!items.length && !notice) return null
  const expanded = items.length < FOLD_FROM || open
  const preview = items.slice(0, 2).map((item) => item.student.split(/\s+/u)[0]).join(', ') + (items.length > 2 ? ` y ${items.length - 2} más` : '')

  async function decide(item: PendingElectiveRequest, accept: boolean) {
    setBusy(true)
    setError(null)
    try {
      if (accept) await approveElective(String(item.studentId), item.formId)
      else await removeElective(String(item.studentId), item.formId)
      setNotice(accept ? `${item.form} aceptada para ${item.student}.` : `Petición de ${item.student} rechazada: el hueco queda libre.`)
      setConfirming(null)
      notifyNoticesChanged()
      onChanged()
    } catch (decideError) {
      setError(calendarErrorMessage(decideError))
    } finally {
      setBusy(false)
    }
  }

  const title = <h2 id="elective-requests-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Peticiones de optativas{items.length ? ` · ${items.length}` : ''}</h2>
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-1 rounded-soft border border-gold/50 bg-gold/15 px-4 py-3" aria-labelledby="elective-requests-title">
      {items.length >= FOLD_FROM ? (
        <button className="flex min-h-10 items-center gap-3 text-left" type="button" aria-expanded={expanded} onClick={() => setOpen((value) => !value)}>
          <span className="min-w-0 flex-1">
            {title}
            {!expanded ? <small className="block truncate text-xs text-muted">{preview}</small> : null}
          </span>
          <span className={`text-xl leading-none text-muted transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
        </button>
      ) : title}
      {notice ? <p className="m-0 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {expanded ? (
        <ul className="m-0 list-none divide-y divide-ink/10 p-0">
          {items.map((item) => {
            const id = `${item.studentId}-${item.formId}`
            const asking = confirming?.id === id
            return (
              <li key={id} className="flex flex-wrap items-center gap-2 py-2">
                <Link className="min-w-0 flex-1 text-ink no-underline" to={`${base}/${item.studentId}`}>
                  <strong className="block truncate text-sm">{item.student}</strong>
                  <small className="block text-xs text-muted">{item.grade} · {item.form} ({item.style}) · {formatRequestDay(item.requestedOn)}</small>
                </Link>
                {asking ? (
                  <ConfirmChoice
                    question={confirming.accept
                      ? `¿Aceptar ${item.form} como optativa de ${item.student} en ${item.grade}? Quedará como sabida en su currículum.`
                      : `¿Rechazar la petición de ${item.student}? El hueco de ${item.grade} queda libre para que pida otra.`}
                    confirmLabel={confirming.accept ? 'Sí, aceptar' : 'Sí, rechazar'}
                    tone={confirming.accept ? 'join' : 'leave'}
                    compact
                    busy={busy}
                    onConfirm={() => void decide(item, confirming.accept)}
                    onCancel={() => setConfirming(null)}
                  />
                ) : (
                  <span className="flex gap-1.5">
                    <button className="min-h-9 rounded-full bg-red px-3 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={busy} aria-label={`Aceptar ${item.form} para ${item.student}`} onClick={() => { setNotice(null); setConfirming({ id, accept: true }) }}>Aceptar</button>
                    <button className="min-h-9 rounded-full border border-line bg-white px-3 text-xs font-bold text-muted disabled:opacity-50" type="button" disabled={busy} aria-label={`Rechazar ${item.form} de ${item.student}`} onClick={() => { setNotice(null); setConfirming({ id, accept: false }) }}>Rechazar</button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
  )
}
