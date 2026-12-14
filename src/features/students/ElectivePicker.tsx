import { useEffect, useMemo, useRef, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import type { ElectiveCandidate } from './electivesApi'
import { groupByStyle } from './groupByStyle'

/**
 * Hoja para elegir una optativa: primero las formas que ya sabe y después el resto agrupado por
 * estilo (el suyo primero). Solo salen las que el backend admite para ese cinturón.
 */
export function ElectivePicker({ title, intro, actionLabel, preferredStyle, knownLabel, loadCandidates, onPick, onClose }: {
  title: string
  intro: string
  actionLabel: string
  preferredStyle?: string
  knownLabel: string
  loadCandidates: () => Promise<ElectiveCandidate[]>
  onPick: (formId: number) => Promise<void>
  onClose: () => void
}) {
  const [candidates, setCandidates] = useState<ElectiveCandidate[] | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Las formas se piden una sola vez al abrir la hoja, aunque quien la abre se vuelva a dibujar.
  const load = useRef(loadCandidates)
  useEffect(() => {
    let active = true
    load.current()
      .then((loaded) => { if (active) setCandidates(loaded) })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [])

  const groups = useMemo(() => {
    const known = (candidates ?? []).filter((form) => form.known)
    const rest = (candidates ?? []).filter((form) => !form.known)
    return [
      ...(known.length ? [[knownLabel, known] as [string, ElectiveCandidate[]]] : []),
      ...groupByStyle(rest, (form) => form.style, preferredStyle),
    ]
  }, [candidates, knownLabel, preferredStyle])

  async function save() {
    if (chosen === null) return
    setSaving(true)
    setError(null)
    try {
      await onPick(chosen)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="button" disabled={chosen === null || saving} onClick={() => void save()}>{saving ? 'Guardando…' : actionLabel}</button>}
    >
      <p className="m-0 text-sm text-muted">{intro}</p>
      {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {!candidates && !error ? <p className="m-0 text-sm text-muted">Cargando formas…</p> : null}
      {candidates && !candidates.length ? <p className="m-0 text-sm text-muted">No hay formas que se puedan elegir como optativa en este cinturón.</p> : null}
      {groups.map(([groupName, forms]) => (
        <fieldset key={groupName} className="m-0 grid gap-1 border-0 p-0">
          <legend className="mb-1 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{groupName}</legend>
          {forms.map((form) => (
            <label key={form.formId} className={`flex min-h-11 items-center gap-3 rounded-soft border px-3 text-sm ${chosen === form.formId ? 'border-ink bg-ink/5' : 'border-line bg-white'}`}>
              <input className="size-4 shrink-0 accent-red" type="radio" name="elective" value={form.formId} checked={chosen === form.formId} onChange={() => setChosen(form.formId)} />
              <span className="min-w-0 flex-1">
                <strong className="block text-ink">{form.name}</strong>
                {form.known ? <span className="block text-xs text-muted">{form.style}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
    </Sheet>
  )
}
