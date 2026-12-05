import { useState } from 'react'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { addKnownForms, todayKey, type PendingValidation } from '../students/studentsApi'

/** Formas que los alumnos han puesto al 100 %, pendientes de validar (solo admin). «Validar» las pasa a sabidas. */
export function PendingValidations({ items, onValidated }: { items: PendingValidation[]; onValidated: (item: PendingValidation) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!items.length) return null

  async function validate(item: PendingValidation) {
    const itemKey = `${item.id_alumno}-${item.id_forma}`
    setBusy(itemKey)
    setError(null)
    try {
      await addKnownForms(item.id_alumno, [item.id_forma], todayKey())
      onValidated(item)
    } catch (validateError) {
      setError(calendarErrorMessage(validateError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-1 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-labelledby="pending-validations-title">
      <h2 id="pending-validations-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Para validar · {items.length}</h2>
      <ul className="m-0 list-none divide-y divide-ink/10 p-0">
        {items.map((item) => (
          <li key={`${item.id_alumno}-${item.id_forma}`} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm text-ink">{item.alumno}</strong>
              <small className="block truncate text-xs text-muted">{item.forma} · {item.estilo}</small>
            </span>
            <button
              className="min-h-9 shrink-0 rounded-full bg-red px-4 text-xs font-bold text-white disabled:opacity-50"
              type="button"
              disabled={busy !== null}
              onClick={() => void validate(item)}
              aria-label={`Validar ${item.forma} de ${item.alumno}`}
            >
              {busy === `${item.id_alumno}-${item.id_forma}` ? 'Validando…' : 'Validar'}
            </button>
          </li>
        ))}
      </ul>
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
    </section>
  )
}
