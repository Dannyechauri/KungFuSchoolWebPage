import { TableHead, tableColumns, tableRowClass } from '../../components/ResponsiveTable'
import { t } from '../../i18n/i18n'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { ConfirmChoice } from '../../components/ConfirmChoice'
import { Sheet } from '../../components/Sheet'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { BeltMark } from '../students/BeltMark'
import {
  addGradeForms,
  createForm,
  getForms,
  getGradeForms,
  getGrades,
  getStyles,
  key,
  removeGradeForm,
  setGradeElectives,
  setGradeFormOptional,
  type FormRow,
  type GradeFormRow,
  type GradeRow,
  type StyleRow,
} from '../students/studentsApi'
import { Loading } from '../../motion/Loading'

type Data = { styles: StyleRow[]; grades: GradeRow[]; forms: FormRow[]; gradeForms: GradeFormRow[] }

// Se puede buscar por el nombre en castellano o por el que se ve en catalán.
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const inputClass = 'min-h-11 w-full rounded-soft border border-line bg-white px-3 text-base text-ink'

/** Elegir varias formas del estilo para un grado (solo las de su estilo cuentan para el examen). */
function AddFormsSheet({ grade, forms, taken, onClose, onSaved }: { grade: GradeRow; forms: FormRow[]; taken: Set<string>; onClose: () => void; onSaved: (count: number) => void }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const term = normalize(query.trim())
  const shown = forms.filter((form) => !term || normalize(`${form.nombre} ${t(form.nombre)}`).includes(term))

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await addGradeForms(key(grade.id_grado), [...selected])
      onSaved(selected.size)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={`Añadir formas · ${grade.nombre}`}
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="button" disabled={saving || !selected.size} onClick={() => void save()}>{saving ? 'Guardando…' : selected.size ? `Añadir ${selected.size} ${selected.size === 1 ? 'forma' : 'formas'}` : 'Elige formas'}</button>}
    >
      <input className={inputClass} type="search" placeholder="Buscar forma" aria-label="Buscar forma" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      <p className="m-0 text-xs text-muted">Se añaden como obligatorias; luego puedes marcar alguna como opcional.</p>
      <ul className="m-0 grid list-none gap-0.5 p-0" aria-label="Formas del estilo">
        {shown.map((form) => {
          const formId = key(form.id_forma)
          const inGrade = taken.has(formId)
          return (
            <li key={formId}>
              <label className={`flex min-h-11 items-center gap-3 rounded-soft px-1 text-sm ${inGrade ? 'text-muted' : 'text-ink'}`}>
                <input
                  className="size-5 accent-red"
                  type="checkbox"
                  checked={inGrade || selected.has(formId)}
                  disabled={inGrade}
                  onChange={() => setSelected((current) => {
                    const next = new Set(current)
                    if (next.has(formId)) next.delete(formId)
                    else next.add(formId)
                    return next
                  })}
                />
                <span className="flex-1">{form.nombre}</span>
                {inGrade ? <small className="text-xs">ya en este grado</small> : null}
              </label>
            </li>
          )
        })}
      </ul>
      {!shown.length ? <p className="m-0 text-sm text-muted">No hay formas con ese nombre.</p> : null}
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
    </Sheet>
  )
}

/** Crear una forma nueva en el estilo elegido. */
function NewFormSheet({ style, onClose, onSaved }: { style: StyleRow; onClose: () => void; onSaved: (name: string) => void }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('nombre')).trim()
    setSaving(true)
    setError(null)
    try {
      await createForm(key(style.id_estilo), name, String(data.get('descripcion') ?? '').trim() || null)
      onSaved(name)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={`Nueva forma · ${style.nombre}`}
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="submit" form="new-form-form" disabled={saving}>{saving ? 'Guardando…' : 'Crear forma'}</button>}
    >
      <form id="new-form-form" className="grid gap-3" onSubmit={(event) => void save(event)}>
        <label className="grid gap-1.5 text-sm font-bold text-muted">Nombre<input className={inputClass} name="nombre" maxLength={100} required /></label>
        <label className="grid gap-1.5 text-sm font-bold text-muted">Descripción (opcional)<input className={inputClass} name="descripcion" maxLength={255} /></label>
        {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      </form>
    </Sheet>
  )
}

/**
 * Cuántas optativas pide un cinturón. El − / + solo cambia el número en pantalla; se guarda de una
 * vez con «Aplicar», sin una llamada al servidor por cada toque.
 */
function ElectivesCounter({ gradeName, saved, disabled, onApply }: { gradeName: string; saved: number; disabled: boolean; onApply: (count: number) => Promise<unknown> }) {
  const [count, setCount] = useState(saved)
  const changed = count !== saved
  return (
    <div className="mt-1 grid gap-2 border-t border-line pt-2" role="group" aria-label={`Optativas que pide ${gradeName}`}>
      <div className="flex min-h-12 items-center gap-3">
        <span className="min-w-0 flex-1 text-sm text-ink">
          <strong className="block">Optativas que pide este cinturón</strong>
          <small className="block text-xs text-muted">Cada alumno tiene las suyas. Con 0 no se piden.</small>
        </span>
        <button className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-lg font-bold text-ink disabled:opacity-40" type="button" disabled={disabled || count <= 0} aria-label={`Una optativa menos en ${gradeName}`} onClick={() => setCount((value) => value - 1)}>−</button>
        <output className="w-6 text-center text-lg font-bold tabular-nums text-ink" aria-live="polite">{count}</output>
        <button className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-lg font-bold text-ink disabled:opacity-40" type="button" disabled={disabled || count >= 10} aria-label={`Una optativa más en ${gradeName}`} onClick={() => setCount((value) => value + 1)}>+</button>
      </div>
      {changed ? (
        <div className="flex flex-wrap justify-end gap-2">
          <button className="min-h-9 rounded-full px-3 text-xs font-bold text-muted" type="button" disabled={disabled} onClick={() => setCount(saved)}>Deshacer</button>
          <button className="min-h-9 rounded-full bg-red px-4 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={disabled} onClick={() => void onApply(count)}>Aplicar ({saved} → {count})</button>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Gestión › Grados y formas (ticket C2): por estilo, sus grados en orden y, en cada uno, sus formas
 * (obligatoria u opcional). Las obligatorias son las del examen para el grado siguiente.
 * Crear o reordenar grados se hace en el modo avanzado.
 */
const GRADE_COLUMNS = '1rem minmax(12rem,1fr) minmax(0,2fr) 1.5rem'

export function GradesFormsPage() {
  const [data, setData] = useState<Data | null>(null)
  const [styleId, setStyleId] = useState<string | null>(null)
  const [openGrade, setOpenGrade] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'add' | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getStyles(), getGrades(), getForms(), getGradeForms()])
      .then(([styles, grades, forms, gradeForms]) => { if (active) { setData({ styles, grades, forms, gradeForms }); setError(null) } })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [reload])

  // Estilos con más grados primero (los que la escuela usa); los demás detrás.
  const styles = useMemo(() => {
    const gradeCount = (id: string) => (data?.grades ?? []).filter((grade) => key(grade.id_estilo) === id).length
    return [...(data?.styles ?? [])].sort((a, b) => gradeCount(key(b.id_estilo)) - gradeCount(key(a.id_estilo)) || a.nombre.localeCompare(b.nombre, 'es'))
  }, [data])
  const currentStyleId = styleId ?? (styles[0] ? key(styles[0].id_estilo) : null)
  const currentStyle = styles.find((style) => key(style.id_estilo) === currentStyleId)
  const grades = (data?.grades ?? []).filter((grade) => key(grade.id_estilo) === currentStyleId).sort((a, b) => (a.orden_grado ?? 0) - (b.orden_grado ?? 0))
  const styleForms = (data?.forms ?? []).filter((form) => key(form.id_estilo) === currentStyleId).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const formById = new Map((data?.forms ?? []).map((form) => [key(form.id_forma), form]))
  const rowsOf = (gradeId: string) => (data?.gradeForms ?? []).filter((row) => key(row.id_grado) === gradeId)
  const openGradeRow = grades.find((grade) => key(grade.id_grado) === openGrade)

  async function run(busyKey: string, action: () => Promise<unknown>) {
    setBusy(busyKey)
    setError(null)
    setNotice(null)
    try {
      await action()
      setReload((value) => value + 1)
    } catch (actionError) {
      setError(calendarErrorMessage(actionError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 pb-20 lg:mx-0 lg:max-w-4xl lg:pb-0">
      <BackLink to="/gestion" label="Volver a Gestión" />
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Grados y formas</h1>
      <p className="m-0 text-sm text-muted">Las formas obligatorias de un grado son las del examen para el siguiente cinturón.</p>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Estilo">
        {styles.map((style) => {
          const id = key(style.id_estilo)
          const on = id === currentStyleId
          return <button key={id} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold ${on ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-muted'}`} type="button" aria-pressed={on} onClick={() => { setStyleId(id); setOpenGrade(null); setNotice(null) }}>{style.nombre}</button>
        })}
      </div>

      {notice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {!data && !error ? <Loading className="m-0 text-sm text-muted">Cargando grados…</Loading> : null}

      {data && currentStyle ? (
        <PanelCard className="px-4 py-1">
          {!grades.length ? <p className="m-0 py-3 text-sm text-muted">{currentStyle.nombre} todavía no tiene grados. Se crean en el modo avanzado.</p> : (<>
            <TableHead className="pt-3" columns={['', 'Cinturón', 'Formas', '']} template={GRADE_COLUMNS} />
            <ul className="m-0 list-none divide-y divide-line p-0" aria-label={`Grados de ${currentStyle.nombre}`}>
              {grades.map((grade) => {
                const gradeId = key(grade.id_grado)
                const rows = rowsOf(gradeId).sort((a, b) => Number(a.es_opcional) - Number(b.es_opcional) || (formById.get(key(a.id_forma))?.nombre ?? '').localeCompare(formById.get(key(b.id_forma))?.nombre ?? '', 'es'))
                const optional = rows.filter((row) => row.es_opcional).length
                const electives = Number(grade.formas_optativas ?? 0)
                const open = openGrade === gradeId
                return (
                  <li key={gradeId}>
                    <button className={`flex min-h-14 w-full items-center gap-3 py-2 text-left ${tableRowClass}`} style={tableColumns(GRADE_COLUMNS)} type="button" aria-expanded={open} onClick={() => setOpenGrade(open ? null : gradeId)}>
                      <BeltMark color={grade.color_cinturon} className="size-4 ring-1 ring-ink/15" />
                      <span className="min-w-0 flex-1 lg:contents">
                        <strong className="block truncate text-sm text-ink">{grade.nombre}</strong>
                        <small className="block text-xs text-muted">{rows.length} {rows.length === 1 ? 'forma' : 'formas'}{optional ? ` · ${optional} ${optional === 1 ? 'opcional' : 'opcionales'}` : ''}{electives ? ` · ${electives} ${electives === 1 ? 'optativa' : 'optativas'}` : ''}</small>
                      </span>
                      <span className={`text-xl leading-none text-muted transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
                    </button>
                    {open ? (
                      <div className="grid gap-1 pb-3 pl-7 lg:max-w-2xl">
                        {rows.length ? (
                          <ul className="m-0 list-none divide-y divide-line p-0" aria-label={`Formas de ${grade.nombre}`}>
                            {rows.map((row) => {
                              const formId = key(row.id_forma)
                              const name = formById.get(formId)?.nombre ?? `Forma ${formId}`
                              const rowKey = `${gradeId}-${formId}`
                              return (
                                <li key={formId} className="grid text-sm">
                                  <div className="flex min-h-11 items-center gap-2">
                                  <span className="min-w-0 flex-1 text-ink">{name}</span>
                                  <button className={`min-h-8 shrink-0 rounded-full border px-2.5 text-xs font-bold disabled:opacity-50 ${row.es_opcional ? 'border-line text-muted' : 'border-ink/20 bg-ink/5 text-ink'}`} type="button" disabled={busy !== null} aria-label={`${name}: ${row.es_opcional ? 'opcional' : 'obligatoria'}. Cambiar`} onClick={() => void run(rowKey, () => setGradeFormOptional(gradeId, formId, !row.es_opcional))}>
                                    {row.es_opcional ? 'opcional' : 'obligatoria'}
                                  </button>
                                  <button className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 disabled:opacity-50" type="button" disabled={busy !== null} aria-label={`Quitar ${name} de ${grade.nombre}`} onClick={() => setConfirmRemove(rowKey)}>
                                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                                  </button>
                                  </div>
                                  {/* La confirmación va debajo, sin mover la fila (la etiqueta se queda en su sitio). */}
                                  {confirmRemove === rowKey ? (
                                    <div className="pb-2">
                                      <ConfirmChoice question={`¿Quitar ${name} de ${grade.nombre}? Dejará de contar para este cinturón.`} confirmLabel="Sí, quitar" tone="leave" compact busy={busy !== null} onConfirm={() => { setConfirmRemove(null); void run(rowKey, () => removeGradeForm(gradeId, formId)) }} onCancel={() => setConfirmRemove(null)} />
                                    </div>
                                  ) : null}
                                </li>
                              )
                            })}
                          </ul>
                        ) : <p className="m-0 text-sm text-muted">Este grado todavía no tiene formas.</p>}
                        <button className="min-h-10 w-fit text-sm font-bold text-red-dark" type="button" onClick={() => setSheet('add')}>+ Añadir formas</button>
                        <ElectivesCounter key={`${gradeId}-${electives}`} gradeName={grade.nombre} saved={electives} disabled={busy !== null} onApply={(count) => run(`${gradeId}-optativas`, () => setGradeElectives(gradeId, count))} />
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </>)}
        </PanelCard>
      ) : null}

      {data && currentStyle ? (
        <button className="min-h-11 justify-self-start rounded-full bg-red px-5 text-sm font-bold text-white" type="button" onClick={() => { setNotice(null); setSheet('new') }}>+ Nueva forma de {currentStyle.nombre}</button>
      ) : null}

      {sheet === 'add' && openGradeRow ? (
        <AddFormsSheet
          grade={openGradeRow}
          forms={styleForms}
          taken={new Set(rowsOf(key(openGradeRow.id_grado)).map((row) => key(row.id_forma)))}
          onClose={() => setSheet(null)}
          onSaved={(count) => { setSheet(null); setNotice(`${count} ${count === 1 ? 'forma añadida' : 'formas añadidas'} a ${openGradeRow.nombre}.`); setReload((value) => value + 1) }}
        />
      ) : null}
      {sheet === 'new' && currentStyle ? (
        <NewFormSheet style={currentStyle} onClose={() => setSheet(null)} onSaved={(name) => { setSheet(null); setNotice(`Forma «${name}» creada en ${currentStyle.nombre}. Ya puedes añadirla a un grado.`); setReload((value) => value + 1) }} />
      ) : null}
    </section>
  )
}
