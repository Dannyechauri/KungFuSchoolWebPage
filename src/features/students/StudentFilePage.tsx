import { TableHead, tableColumns, tableRowClass } from '../../components/ResponsiveTable'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { apiRequest } from '../../api/client'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { useAuth } from '../auth/useAuth'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { StudentDataSheet } from '../management/StudentDataSheet'
import { beltAndStyle } from './belt'
import { BeltMark } from './BeltMark'
import { PersonMark } from './PersonMark'
import {
  addKnownForms,
  addOptionalForms,
  removeKnownForm,
  removeOptionalForm,
  updateStudent,
  getForms,
  getGradeForms,
  getGrades,
  getStudents,
  getStyles,
  key,
  todayKey,
  type FormRow,
  type GradeFormRow,
  type GradeRow,
  type StudentRow,
  type StyleRow,
} from './studentsApi'
import { groupByStyle } from './groupByStyle'
import { ConfirmChoice } from '../../components/ConfirmChoice'
import { ElectivePicker } from './ElectivePicker'
import {
  approveElective,
  assignElective,
  currentSlot,
  exemptForm,
  formatRequestDay,
  freeSlots,
  getStudentElectiveCandidates,
  getStudentElectives,
  notifyNoticesChanged,
  pastExemptions,
  removeElective,
  type ElectiveSlot,
} from './electivesApi'
import { ExemptedForms, ExemptionNote } from './Exemptions'
import { FormName, FormSheet, type FormDetail } from './FormSheet'
import { currentLocale, t } from '../../i18n/i18n'
import { Loading } from '../../motion/Loading'

type KnownForm = {
  id_forma: string
  fecha_aprendida: string
  nombre: string
  descripcion?: string | null
  id_estilo: string
  estilo: string
  /** Cinturón al que pertenece la forma (currículum marcial); null si no está en ningún currículo. */
  cinturon_id?: string | null
  cinturon_nombre?: string | null
  cinturon_color?: string | null
  cinturon_tipo?: 'obligatoria' | 'optativa' | null
}
type FormBelt = { name: string; order: number; kind: 'obligatoria' | 'optativa' }
/** `opcional`: no es de su cinturón; se la añadió el admin para aprenderla cuando quiera. */
type LearningForm = { id_forma: string; porcentaje: number; fecha_actualizacion: string; opcional?: boolean }
type StudentComment = { id: number; authorId: number; author: string; role: 'ADMIN' | 'INSTRUCTOR'; comment: string; createdAt: string }

const dateFormatter = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
const monthFormatter = new Intl.DateTimeFormat(currentLocale(), { month: 'long', year: 'numeric' })
const commentFormatter = new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium', timeStyle: 'short' })
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function formatDay(value: string | null | undefined) {
  if (!value) return 'Sin indicar'
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return dateFormatter.format(new Date(year!, month! - 1, day!))
}

function Fold({ title, meta, children, open = false }: { title: string; meta?: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group border-t border-line first:border-t-0" open={open}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 font-bold text-ink">
        <span>{title}</span>
        <span className="flex items-center gap-2 text-sm text-muted">{meta}<span className="transition-transform group-open:rotate-90" aria-hidden="true">›</span></span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

/**
 * El cinturón de cada forma, con la misma regla que el currículum: el de la optativa si lo es de este
 * alumno; si no, el más bajo de su estilo donde es obligatoria.
 */
function formBelts(data: { grades: GradeRow[]; forms: FormRow[]; gradeForms: GradeFormRow[] } | null, slots: ElectiveSlot[]) {
  const belts = new Map<string, FormBelt>()
  const styleOf = new Map((data?.forms ?? []).map((form) => [key(form.id_forma), key(form.id_estilo)]))
  const gradeById = new Map((data?.grades ?? []).map((grade) => [key(grade.id_grado), grade]))
  const rank = { optativa: 0, obligatoria: 1 }
  const consider = (formId: string, belt: FormBelt) => {
    const best = belts.get(formId)
    if (!best || rank[belt.kind] < rank[best.kind] || (belt.kind === best.kind && belt.order < best.order)) belts.set(formId, belt)
  }
  for (const row of data?.gradeForms ?? []) {
    const grade = gradeById.get(key(row.id_grado))
    if (grade && !row.es_opcional && key(grade.id_estilo) === styleOf.get(key(row.id_forma))) consider(key(row.id_forma), { name: grade.nombre, order: grade.orden_grado ?? 0, kind: 'obligatoria' })
  }
  for (const slot of slots) for (const elective of slot.electives) if (elective.status === 'APROBADA') consider(String(elective.formId), { name: slot.name, order: slot.order, kind: 'optativa' })
  return (formId: string) => belts.get(formId)
}

/**
 * Selector de formas agrupado por estilo (petición del equipo): buscador, el estilo del alumno
 * primero, cada una con su cinturón y varias a la vez. Se añaden como sabidas, con una fecha, o para
 * aprenderlas como opcionales; las que no se pueden añadir salen en gris. No sirve para cubrir las
 * optativas que faltan: si hay alguna, lo dice y lleva a donde se eligen.
 */
function FormsPicker({ forms, styles, studentStyleId, beltOf, knownIds, learningIds, onShowGaps, onClose, onSave }: {
  forms: FormRow[]
  styles: StyleRow[]
  studentStyleId: string
  beltOf: (formId: string) => FormBelt | undefined
  knownIds: Set<string>
  /** Las de su cinturón y las opcionales que ya aprende. */
  learningIds: Set<string>
  /** Solo si le faltan optativas de cinturones anteriores. */
  onShowGaps?: () => void
  onClose: () => void
  /** Sin fecha, son para aprenderlas. */
  onSave: (formIds: string[], learnedOn: string | null) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [styleFilter, setStyleFilter] = useState<string | null>(studentStyleId || null)
  const [toLearn, setToLearn] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [learnedOn, setLearnedOn] = useState(todayKey())
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set([studentStyleId]))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const taken = (formId: string) => knownIds.has(formId) ? 'ya la sabe' : toLearn && learningIds.has(formId) ? 'ya la aprende' : null
  const selected = [...picked].filter((formId) => !taken(formId))
  const styleName = new Map(styles.map((style) => [key(style.id_estilo), style.nombre]))
  const term = normalize(query.trim())
  const visible = forms.filter((form) => (!styleFilter || key(form.id_estilo) === styleFilter) && (!term || normalize(`${form.nombre} ${t(form.nombre)}`).includes(term)))
  const groups = groupByStyle(visible, (form) => key(form.id_estilo), studentStyleId)
  const styleOptions = groupByStyle(forms, (form) => key(form.id_estilo), studentStyleId).map(([id, items]) => ({ id, count: items.length }))

  function toggle(formId: string) {
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(formId)) next.delete(formId)
      else next.add(formId)
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await onSave(selected, toLearn ? null : learnedOn)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid items-end bg-ink/55 lg:place-items-center lg:p-4" role="presentation" onClick={onClose}>
      <div className="grid max-h-[88dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto] rounded-t-panel bg-paper shadow-xl lg:max-w-xl lg:rounded-panel" role="dialog" aria-modal="true" aria-labelledby="forms-picker-title" onClick={(event) => event.stopPropagation()}>
        <div className="grid gap-2 p-4 pb-2">
          <span className="mx-auto block h-1.5 w-11 rounded-full bg-line lg:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 id="forms-picker-title" className="m-0 text-xl font-bold text-ink">Añadir formas</h2>
            <button className="grid size-9 place-items-center rounded-full border border-line text-lg font-bold text-red-dark" type="button" onClick={onClose} aria-label="Cerrar">×</button>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-ink/5 p-1" role="group" aria-label="Cómo se añaden">
            {[{ label: 'Ya las sabe', value: false }, { label: 'Las va a aprender', value: true }].map((option) => (
              <button key={option.label} className={`min-h-10 rounded-full px-2 text-sm font-bold ${toLearn === option.value ? 'bg-ink text-cream' : 'text-muted'}`} type="button" aria-pressed={toLearn === option.value} onClick={() => setToLearn(option.value)}>{option.label}</button>
            ))}
          </div>
          {onShowGaps ? (
            <p className="m-0 text-sm text-muted">
              Las optativas que le faltan de cinturones anteriores se eligen aparte. <button className="font-bold text-red-dark underline" type="button" onClick={onShowGaps}>Ver cuáles</button>
            </p>
          ) : null}
          <input className="min-h-11 rounded-soft border border-line bg-white px-3 text-base text-ink" type="search" placeholder="Buscar forma" aria-label="Buscar forma" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label="Estilo">
            {[{ id: null as string | null, label: 'Todos' }, ...styleOptions.map((option) => ({ id: option.id as string | null, label: `${styleName.get(option.id) ?? 'Sin estilo'}${option.id === studentStyleId ? ' · su estilo' : ''}` }))].map((option) => (
              <button key={option.id ?? 'todos'} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold ${styleFilter === option.id ? 'border-ink bg-ink text-cream' : 'border-line bg-white text-muted'}`} type="button" aria-pressed={styleFilter === option.id} onClick={() => setStyleFilter(option.id)}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-4">
          {groups.length === 0 ? <p className="m-0 py-3 text-sm text-muted">No hay formas con ese nombre.</p> : groups.map(([styleId, items]) => {
            // Con un estilo elegido o buscando, todo abierto; si no, solo el del alumno (el resto, a un toque).
            const open = Boolean(styleFilter) || Boolean(term) || openGroups.has(styleId)
            return (
              <section key={styleId} className="border-t border-line first:border-t-0">
                <button className="flex min-h-11 w-full items-center justify-between gap-2 text-left" type="button" aria-expanded={open} onClick={() => setOpenGroups((current) => { const next = new Set(current); if (next.has(styleId)) next.delete(styleId); else next.add(styleId); return next })}>
                  <h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{styleName.get(styleId) ?? 'Sin estilo'}</h3>
                  <span className="text-xs font-bold text-muted">{items.length} {open ? '▾' : '▸'}</span>
                </button>
                {open ? (
                  <ul className="m-0 list-none p-0 pb-2">
                    {[...items].sort((a, b) => (beltOf(key(a.id_forma))?.order ?? Infinity) - (beltOf(key(b.id_forma))?.order ?? Infinity) || a.nombre.localeCompare(b.nombre, 'es')).map((form) => {
                      const formId = key(form.id_forma)
                      const reason = taken(formId)
                      const belt = beltOf(formId)
                      return (
                        <li key={formId}>
                          <label className={`flex min-h-10 items-center gap-3 text-sm ${reason ? 'text-muted' : 'text-ink'}`}>
                            <input className="size-4.5 accent-red" type="checkbox" disabled={reason !== null} checked={reason !== null || picked.has(formId)} onChange={() => toggle(formId)} />
                            <span className="min-w-0 flex-1 py-1">
                              {form.nombre}
                              {belt ? <small className="block text-xs text-muted">{belt.name} · {belt.kind}</small> : null}
                            </span>
                            {reason ? <small className="shrink-0 text-xs text-muted">{reason}</small> : null}
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                ) : null}
              </section>
            )
          })}
        </div>
        <div className="grid gap-2 border-t border-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {toLearn ? <p className="m-0 flex min-h-10 items-center text-sm text-muted">Empiezan al 0 %, como opcionales. No cuentan para el examen.</p> : (
            <label className="flex items-center justify-between gap-3 text-sm font-bold text-muted">
              Aprendidas el
              <input className="min-h-10 rounded-soft border border-line bg-white px-2 text-sm text-ink" type="date" value={learnedOn} max={todayKey()} onChange={(event) => setLearnedOn(event.currentTarget.value)} />
            </label>
          )}
          {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
          <button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="button" disabled={saving || selected.length === 0 || (!toLearn && !learnedOn)} onClick={() => void save()}>
            {saving ? 'Guardando…' : selected.length ? `Añadir ${selected.length} ${selected.length === 1 ? 'forma' : 'formas'}` : 'Elige las formas'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Notes({ studentId, viewerId, viewerRole, isAdmin }: { studentId: string; viewerId: number; viewerRole: string; isAdmin: boolean }) {
  const [comments, setComments] = useState<StudentComment[] | null>(null)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = `/api/database/students/${encodeURIComponent(studentId)}/comments`

  useEffect(() => {
    let active = true
    apiRequest<StudentComment[]>(url)
      .then((loaded) => { if (active) setComments(loaded) })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [url])

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim()) return
    setSaving(true)
    setError(null)
    try {
      const saved = await apiRequest<StudentComment>(url, { method: 'POST', body: JSON.stringify({ comment: text.trim() }) })
      setComments((current) => [saved, ...(current ?? [])])
      setText('')
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function remove(commentId: number) {
    setError(null)
    try {
      await apiRequest(`${url}/${commentId}`, { method: 'DELETE' })
      setComments((current) => (current ?? []).filter((entry) => entry.id !== commentId))
    } catch (deleteError) {
      setError(calendarErrorMessage(deleteError))
    }
  }

  return (
    <div className="grid gap-3">
      <form className="grid gap-2" onSubmit={(event) => void add(event)}>
        <label className="sr-only" htmlFor={`note-${studentId}`}>Añadir nota</label>
        <textarea id={`note-${studentId}`} className="min-h-20 rounded-soft border border-line bg-white p-3 text-sm text-ink" placeholder="Añadir una nota sobre el alumno" maxLength={4000} value={text} onChange={(event) => setText(event.currentTarget.value)} />
        <button className="min-h-10 w-fit rounded-full bg-ink px-4 text-sm font-bold text-white disabled:opacity-50" type="submit" disabled={saving || !text.trim()}>{saving ? 'Guardando…' : 'Añadir nota'}</button>
      </form>
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {/* Si fallan, solo se ve el error: un «cargando» sin fin dejaría tapada la ficha entera. */}
      {comments === null ? (error ? null : <Loading className="m-0 text-sm text-muted">Cargando notas…</Loading>) : comments.length === 0 ? <p className="m-0 text-sm text-muted">Todavía no hay notas.</p> : (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {comments.map((entry) => (
            <li key={entry.id} className="py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted">
                <strong className="text-sm text-ink">{entry.author}</strong>
                <span className="flex items-center gap-3">
                  <time dateTime={entry.createdAt}>{commentFormatter.format(new Date(entry.createdAt))}</time>
                  {isAdmin || (entry.role === viewerRole && entry.authorId === viewerId) ? <button className="font-bold text-red-dark underline" type="button" onClick={() => void remove(entry.id)} aria-label={`Borrar nota de ${entry.author}`}>Borrar</button> : null}
                </span>
              </div>
              <p className="m-0 mt-1 whitespace-pre-wrap text-sm text-ink">{entry.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Ficha de un alumno para el instructor y el admin: el mismo diseño que Mi ficha. */
/** Columnas de las formas en el ordenador: forma, estilo, estado, avance y cambiar avance. */
const FORM_COLUMNS = 'minmax(12rem,1.5fr) minmax(8rem,1fr) 6.5rem minmax(7rem,10rem) minmax(8rem,auto)'

/** Lo que el admin puede hacer con una forma del alumno, con su explicación, al final de la ficha de la forma. */
function FormAction({ label, hint, disabled, onClick }: { label: string; hint: string; disabled: boolean; onClick: () => void }) {
  return (
    <div className="mt-1 grid gap-2 border-t border-line pt-3">
      <p className="m-0 text-sm text-muted">{hint}</p>
      <button className="min-h-11 rounded-full border border-red px-4 text-sm font-bold text-red-dark disabled:opacity-50" type="button" disabled={disabled} onClick={onClick}>{label}</button>
    </div>
  )
}

export function StudentFilePage({ management = false, embedded = false }: { management?: boolean; embedded?: boolean }) {
  const { studentId = '' } = useParams()
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const base = management ? '/gestion/alumnos' : '/alumnos'
  const [data, setData] = useState<{ students: StudentRow[]; grades: GradeRow[]; styles: StyleRow[]; forms: FormRow[]; gradeForms: GradeFormRow[] } | null>(null)
  const [known, setKnown] = useState<KnownForm[]>([])
  const [learning, setLearning] = useState<LearningForm[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [busyForm, setBusyForm] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [dataVersion, setDataVersion] = useState(0)
  const [editing, setEditing] = useState(false)
  const [slots, setSlots] = useState<ElectiveSlot[]>([])
  const [electivePicker, setElectivePicker] = useState<ElectiveSlot | null>(null)
  // La forma abierta y, si se puede cambiar, qué es para el alumno en qué cinturón (solo admin, en Gestión).
  const [shownForm, setShownForm] = useState<{ detail: FormDetail; formId: string; slot?: ElectiveSlot; kind?: 'obligatoria' | 'optativa' | 'opcional'; known: boolean } | null>(null)
  // Eximir de una obligatoria del cinturón actual o de uno superado (solo admin).
  const [exempting, setExempting] = useState<{ slot: ElectiveSlot; formId: number; name: string } | null>(null)
  // Decisiones que un toque por error estropearía (aceptar, rechazar, quitar): se confirman en el sitio.
  const [confirming, setConfirming] = useState<{ key: string; question: string; label: string; tone: 'join' | 'leave'; run: () => Promise<unknown>; message: string } | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getStudents(), getGrades(), getStyles(), getForms(), getGradeForms()])
      .then(([students, grades, styles, forms, gradeForms]) => { if (active) setData({ students, grades, styles, forms, gradeForms }) })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [dataVersion])

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest<KnownForm[]>(`/api/database/students/${encodeURIComponent(studentId)}/known-forms`, { cache: 'no-store' }),
      apiRequest<LearningForm[]>(`/api/database/students/${encodeURIComponent(studentId)}/learning-forms`, { cache: 'no-store' }),
      // Las optativas no deben impedir ver la ficha si fallan.
      getStudentElectives(studentId).catch(() => [] as ElectiveSlot[]),
    ])
      .then(([loadedKnown, loadedLearning, loadedSlots]) => { if (active) { setKnown(loadedKnown); setLearning(loadedLearning); setSlots(Array.isArray(loadedSlots) ? loadedSlots : []) } })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [studentId, version])

  const student = data?.students.find((row) => key(row.id_alumno) === studentId)
  const grade = data?.grades.find((row) => key(row.id_grado) === key(student?.id_grado))
  const styleById = useMemo(() => new Map((data?.styles ?? []).map((style) => [key(style.id_estilo), style.nombre])), [data])
  const studentStyleId = key(grade?.id_estilo ?? student?.id_estilo_principal)
  const knownIds = new Set(known.map((form) => key(form.id_forma)))
  const learningById = new Map(learning.map((form) => [key(form.id_forma), form]))
  const optionalForms = learning.filter((form) => form.opcional)
  const beltOf = useMemo(() => formBelts(data, slots), [data, slots])
  const formById = new Map((data?.forms ?? []).map((form) => [key(form.id_forma), form]))
  const current = currentSlot(slots)
  const exemptedIds = new Set((current?.exemptions ?? []).map((item) => String(item.formId)))
  const required = (data?.gradeForms ?? []).filter((row) => key(row.id_grado) === key(student?.id_grado) && !row.es_opcional && !exemptedIds.has(key(row.id_forma)))

  // Listo para examen: todas las obligatorias de su grado sabidas o al 100 %, y hay un grado siguiente.
  const done = (formId: string) => knownIds.has(formId) || learningById.get(formId)?.porcentaje === 100
  const doneRequired = required.filter((row) => done(key(row.id_forma))).length
  const nextGrade = grade ? (data?.grades ?? [])
    .filter((row) => key(row.id_estilo) === key(grade.id_estilo) && (row.orden_grado ?? 0) > (grade.orden_grado ?? 0))
    .sort((x, y) => (x.orden_grado ?? 0) - (y.orden_grado ?? 0))[0] : undefined
  // Optativas del cinturón actual: cuántas pide y las aprobadas (cuentan para el examen como las obligatorias).
  const currentRequired = current?.required ?? 0
  const currentElectives = (current?.electives ?? []).filter((elective) => elective.status === 'APROBADA')
  // Optativas de cinturones superados todavía por completar (huecos libres o peticiones esperando). Es
  // provisional, para quien entró con un cinturón alto: cuando no falta nada, el recuadro no sale.
  const pastSlots = slots.filter((slot) => !slot.current && slot.required > 0)
  const incompleteSlots = pastSlots.filter((slot) => freeSlots(slot) > 0 || slot.electives.some((elective) => elective.status === 'PENDIENTE'))
  const examReady = Boolean(nextGrade) && required.length + currentRequired > 0
    && required.every((row) => done(key(row.id_forma)))
    && currentElectives.length >= currentRequired
    && currentElectives.every((elective) => done(String(elective.formId)))
  const [confirmPromotion, setConfirmPromotion] = useState(false)
  const pageRef = useRef<HTMLElement>(null)

  async function promote() {
    if (!nextGrade || !student) return
    setBusyForm('promotion')
    setNotice(null)
    try {
      // Al subir de grado, la base de datos registra como sabidas las obligatorias del grado que deja.
      await updateStudent(studentId, { id_grado: key(nextGrade.id_grado) })
      setConfirmPromotion(false)
      setNotice(`¡Ascenso registrado! ${student.nombre} ya es ${nextGrade.nombre}.`)
      setDataVersion((value) => value + 1)
      setVersion((value) => value + 1)
    } catch (promoteError) {
      setError(calendarErrorMessage(promoteError))
    } finally {
      setBusyForm(null)
    }
  }

  async function saveProgress(formId: string, percent: number) {
    setBusyForm(formId)
    try {
      await apiRequest(`/api/database/students/${encodeURIComponent(studentId)}/forms/${encodeURIComponent(formId)}/progress`, { method: 'PUT', body: JSON.stringify({ percent }) })
      setVersion((value) => value + 1)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
    } finally {
      setBusyForm(null)
    }
  }

  /** Sube hasta donde están el aviso y las optativas que faltan. */
  function showTop() {
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    pageRef.current?.scrollIntoView?.({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
  }

  async function electiveAction(busyKey: string, action: () => Promise<unknown>, message: string) {
    setBusyForm(busyKey)
    setNotice(null)
    setError(null)
    try {
      const result = await action()
      setConfirming(null)
      setNotice(message)
      notifyNoticesChanged()
      setVersion((value) => value + 1)
      // Ha quedado un hueco en un cinturón superado: se elige otra arriba, no en el currículum.
      if ((result as { freedGradeId?: number | null } | null)?.freedGradeId) showTop()
    } catch (actionError) {
      setError(calendarErrorMessage(actionError))
      showTop()
    } finally {
      setBusyForm(null)
    }
  }

  function closeForm() {
    setShownForm(null)
    setConfirming(null)
  }

  function startExempting(slot: ElectiveSlot, formId: number, name: string) {
    setNotice(null)
    setExempting({ slot, formId, name })
  }

  async function exempt(substituteFormId: number | null) {
    if (!exempting || !student) return
    await exemptForm(studentId, exempting.slot.gradeId, exempting.formId, substituteFormId)
    setExempting(null)
    setNotice(`Exención guardada: ${exempting.name}.`)
    setVersion((value) => value + 1)
  }

  /** Lo que el admin puede hacer con una forma, desde su ficha. */
  function formActions({ detail: { name }, formId, slot, kind, known: isKnown }: NonNullable<typeof shownForm>) {
    if (!student) return null
    const ask = (question: string, run: () => Promise<unknown>, message: string) => setConfirming({ key: `forma-${formId}`, question, label: 'Sí, quitar', tone: 'leave', run, message })
    const passed = slot && !slot.current
    if (kind === 'opcional') return (
      <>
        <FormAction
          label="Ya la sabe"
          hint="Pasará a su currículum marcial con la fecha de hoy."
          disabled={busyForm !== null}
          onClick={() => setConfirming({ key: `forma-${formId}`, question: `¿${student.nombre} ya sabe ${name}?`, label: 'Sí, ya la sabe', tone: 'join', run: () => addKnownForms(studentId, [formId], todayKey()), message: `${name} ya está en el currículum de ${student.nombre}.` })}
        />
        <FormAction
          label="Quitar de sus opcionales"
          hint="Dejará de aprenderla y se perderá su avance."
          disabled={busyForm !== null}
          onClick={() => ask(`¿Quitar ${name} de las opcionales de ${student.nombre}?`, () => removeOptionalForm(studentId, formId), `${name} ya no es opcional de ${student.nombre}.`)}
        />
      </>
    )
    return (
      <>
        {slot && kind === 'obligatoria' ? (
          <FormAction
            label="Eximir de esta forma"
            hint={slot.current
              ? 'Si no la va a hacer en este cinturón. A cambio se le pide una optativa más.'
              : 'Si no la aprendió en ese cinturón. Dejará de constar como sabida y se le pedirá una optativa más.'}
            disabled={busyForm !== null}
            onClick={() => { startExempting(slot, Number(formId), name); setShownForm(null) }}
          />
        ) : null}
        {slot?.current && kind === 'optativa' ? (
          <FormAction
            label="Quitar de sus optativas"
            hint={!isKnown && (learningById.get(formId)?.porcentaje ?? 0) > 0 ? 'Deja el hueco libre para elegir otra. Como ya la ha empezado, seguirá como opcional.' : 'Deja el hueco libre para elegir otra. Si ya la sabía, la sigue sabiendo.'}
            disabled={busyForm !== null}
            onClick={() => ask(`¿Quitar ${name} de las optativas de ${student.nombre}?`, () => removeElective(studentId, Number(formId)), `${name} ya no es optativa de ${student.nombre}.`)}
          />
        ) : null}
        {/* La obligatoria de un cinturón superado solo sale eximiéndole, para que conste por qué falta. */}
        {isKnown && !(passed && kind === 'obligatoria') ? (
          <FormAction
            label="Quitar del currículum"
            hint={passed && kind ? 'Si se puso por error. Su hueco queda libre para elegir otra.'
              : slot?.current && kind ? 'Si se marcó por error. Volverá a estar pendiente en su cinturón.'
                : 'Si se añadió por error. Dejará de constar como sabida.'}
            disabled={busyForm !== null}
            onClick={() => ask(`¿Quitar ${name} del currículum de ${student.nombre}?`, () => removeKnownForm(studentId, formId), `${name} ya no está en el currículum de ${student.nombre}.`)}
          />
        ) : null}
      </>
    )
  }

  // Al lado de la lista (ordenador) no hace falta «Volver».
  const backButton = embedded ? null : <BackLink to={base} label="Volver a Alumnos" />

  if (error && !data) return <p className="text-sm font-bold text-red-dark" role="alert">{error}</p>
  if (!data) return <Loading className="text-muted">Cargando ficha…</Loading>
  if (!student) return <section className="grid gap-3"><p className="m-0 text-muted">No se encontró este alumno.</p>{backButton}</section>

  const knownGroups = groupByStyle(known, (form) => form.estilo, styleById.get(studentStyleId))

  return (
    <section ref={pageRef} className={`grid scroll-mt-4 grid-cols-[minmax(0,1fr)] gap-4 ${embedded ? '' : 'mx-auto max-w-2xl pb-20 lg:mx-0 lg:pb-0'}`}>
      {backButton}

      <PanelCard className="flex items-center gap-4 p-4">
        <PersonMark name={student.nombre} belt={grade ? { color: grade.color_cinturon } : null} />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 break-words text-xl font-bold text-ink">{student.nombre}</h1>
          <p className="m-0 mt-0.5 font-semibold text-red-dark">{beltAndStyle(grade?.nombre, styleById.get(studentStyleId)) || 'Sin grado asignado'}</p>
          <p className="m-0 mt-0.5 text-sm text-muted">{student.es_instructor ? 'Alumno e instructor' : 'Alumno'} desde {monthFormatter.format(new Date(`${student.fecha_ingreso.slice(0, 10)}T12:00:00`))}</p>
          {!student.activo ? <span className="mt-1 inline-block rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-muted">De baja</span> : null}
          {isAdmin && management && student.es_wushu === false ? <span className="mt-1 ml-1 inline-block rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-muted" title="No practica artes marciales chinas: no ve los cursos solo wushu ni un currículum marcial. Sus datos se conservan.">No wushu</span> : null}
          {isAdmin && management ? (
            <button className="mt-2 block min-h-10 rounded-full border border-line bg-white px-3.5 text-sm font-bold text-red-dark" type="button" onClick={() => { setNotice(null); setEditing(true) }}>Editar datos</button>
          ) : null}
        </div>
      </PanelCard>

      {notice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{notice}</p> : null}

      {examReady && nextGrade ? (
        <section className="grid gap-2 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-label="Listo para examen">
          <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Listo para examen</p>
          <p className="m-0 text-sm text-ink">Tiene todas las formas obligatorias de su grado listas para el examen de <strong>{nextGrade.nombre}</strong>.</p>
          {isAdmin && management ? (confirmPromotion ? (
            <div className="grid gap-2" role="group" aria-label="Confirmar el ascenso">
              <p className="m-0 text-sm text-ink">Pasará a <strong>{nextGrade.nombre}</strong>, las formas de su grado quedarán como sabidas y verá «¡Enhorabuena!» al entrar.</p>
              <div className="flex flex-wrap gap-2">
                <button className="min-h-10 rounded-full bg-red px-4 text-sm font-bold text-white disabled:opacity-50" type="button" disabled={busyForm !== null} onClick={() => void promote()}>{busyForm === 'promotion' ? 'Guardando…' : 'Sí, subir de grado'}</button>
                <button className="min-h-10 rounded-full px-4 text-sm font-bold text-muted" type="button" onClick={() => setConfirmPromotion(false)}>Cancelar</button>
              </div>
            </div>
          ) : (
            <button className="min-h-10 w-fit rounded-full bg-red px-4 text-sm font-bold text-white" type="button" onClick={() => setConfirmPromotion(true)}>Ha aprobado: subir a {nextGrade.nombre}</button>
          )) : null}
        </section>
      ) : null}
      {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}

      {incompleteSlots.length ? (
        <section className="grid gap-2 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-labelledby="pending-electives-title">
          <h2 id="pending-electives-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Optativas de cinturones anteriores por completar</h2>
          <ul className="m-0 grid list-none gap-2 p-0" aria-label="Cinturones por completar">
            {incompleteSlots.map((slot) => (
              <li key={slot.gradeId} className="grid gap-1 rounded-soft bg-white/70 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <BeltMark color={slot.beltColor} className="size-3 shrink-0 ring-1 ring-ink/15" />
                    <strong className="text-ink">{slot.name}</strong>
                    <span className="text-xs font-bold text-muted">{slot.electives.length} de {slot.required} {slot.required === 1 ? 'indicada' : 'indicadas'}</span>
                  </span>
                  {freeSlots(slot) > 0 && isAdmin && management ? (
                    <button className="min-h-9 rounded-full border border-gold bg-white px-3.5 text-xs font-bold text-ink" type="button" aria-label={`Elegir optativa de ${slot.name}`} onClick={() => { setNotice(null); setElectivePicker(slot) }}>+ Elegir optativa</button>
                  ) : null}
                </div>
                <ExemptionNote slot={slot} />
                {slot.electives.filter((elective) => elective.status === 'PENDIENTE').map((elective) => {
                  const confirmKey = `peticion-${elective.formId}`
                  return (
                    <div key={elective.formId} className="grid gap-1.5 border-t border-ink/10 pt-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1">
                          <strong className="text-ink">{elective.name}</strong> <span className="text-xs text-muted">{elective.style}</span>
                          <small className="block text-xs text-muted">Pedida el {formatRequestDay(elective.requestedOn)}</small>
                        </span>
                        {isAdmin && management ? (confirming?.key === confirmKey ? null : (
                          <span className="flex gap-1.5">
                            <button className="min-h-9 rounded-full bg-red px-3 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={busyForm !== null} onClick={() => setConfirming({ key: confirmKey, question: `¿Aceptar ${elective.name} como optativa de ${student.nombre} en ${slot.name}? Quedará como sabida en su currículum.`, label: 'Sí, aceptar', tone: 'join', run: () => approveElective(studentId, elective.formId), message: `${elective.name} aceptada como optativa de ${slot.name}.` })}>Aceptar</button>
                            <button className="min-h-9 rounded-full border border-line bg-white px-3 text-xs font-bold text-muted disabled:opacity-50" type="button" disabled={busyForm !== null} onClick={() => setConfirming({ key: confirmKey, question: `¿Rechazar la petición de ${student.nombre}? El hueco de ${slot.name} queda libre para que pida otra.`, label: 'Sí, rechazar', tone: 'leave', run: () => removeElective(studentId, elective.formId), message: `Petición de ${elective.name} rechazada: el hueco queda libre.` })}>Rechazar</button>
                          </span>
                        )) : <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-red-dark">Pendiente de revisar</span>}
                      </div>
                      {confirming?.key === confirmKey ? (
                        <ConfirmChoice question={confirming.question} confirmLabel={confirming.label} tone={confirming.tone} compact busy={busyForm !== null} onConfirm={() => void electiveAction(confirming.key, confirming.run, confirming.message)} onCancel={() => setConfirming(null)} />
                      ) : null}
                    </div>
                  )
                })}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PanelCard className={`px-4 ${grade || isAdmin || optionalForms.length ? 'pt-4' : ''}`}>
        {grade ? <div className="flex flex-wrap items-baseline justify-between gap-3 lg:justify-start">
          <h2 className="m-0 text-lg font-bold text-ink">Formas de su grado</h2>
          {required.length ? <span className="text-sm font-bold text-muted">{doneRequired} de {required.length} obligatorias</span> : null}
        </div> : null}
        {required.length ? <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((doneRequired / required.length) * 100)}%` }} /></div> : null}
        {required.length || currentElectives.length || optionalForms.length ? <TableHead className="mt-4" columns={['Forma', 'Estilo', 'Estado', 'Avance', '']} template={FORM_COLUMNS} /> : null}
        {grade && !required.length && !exemptedIds.size && currentRequired === 0 ? <p className="m-0 py-3 text-sm text-muted">Su grado todavía no tiene formas asignadas.</p> : null}
        {/* Tres bloques: obligatorias, optativas (si el cinturón pide alguna) y las opcionales que aprende. */}
        {[
          { title: 'Obligatorias', meta: required.length ? `${doneRequired} de ${required.length}` : '', rows: required.map((row) => key(row.id_forma)), kind: 'obligatoria' as const },
          { title: 'Optativas', meta: currentRequired ? `${currentElectives.length} de ${currentRequired}` : '', rows: currentElectives.map((elective) => String(elective.formId)), kind: 'optativa' as const },
          { title: 'Opcionales', meta: '', rows: optionalForms.map((form) => key(form.id_forma)), kind: 'opcional' as const },
        ].map((block) => {
          const isElectives = block.kind === 'optativa'
          const exempted = block.kind === 'obligatoria' ? current?.exemptions ?? [] : []
          if (!block.rows.length && !exempted.length && !(isElectives && currentRequired > 0)) return null
          return (
            <div key={block.title}>
              <h3 className="m-0 mt-3 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{block.title}{block.meta ? ` · ${block.meta}` : ''}</h3>
              {block.rows.length ? <ul className="m-0 list-none divide-y divide-line border-b border-line p-0 last:border-b-0 lg:border-b" aria-label={block.kind === 'opcional' ? block.title : `${block.title} de su grado`}>
                {block.rows.map((formId) => {
                  const form = formById.get(formId)
                  const electiveInfo = isElectives ? currentElectives.find((item) => String(item.formId) === formId) : undefined
                  const name = form?.nombre ?? electiveInfo?.name ?? `Forma ${formId}`
                  const styleName = styleById.get(key(form?.id_estilo)) ?? electiveInfo?.style ?? ''
                  const progress = learningById.get(formId)
                  const isKnown = knownIds.has(formId)
                  const full = !isKnown && progress?.porcentaje === 100
                  return (
                    <li key={formId} className={`grid gap-2 py-3 ${tableRowClass}`} style={tableColumns(FORM_COLUMNS)}>
                      <div className="flex items-center justify-between gap-3 lg:contents">
                        <div className="min-w-0">
                          <FormName name={name} onOpen={() => setShownForm({ detail: { name, style: styleName, description: form?.descripcion }, formId, slot: block.kind === 'opcional' ? undefined : current, kind: block.kind, known: isKnown })} />
                          {styleName && styleName !== styleById.get(studentStyleId) ? <span className="block text-xs text-muted lg:hidden">{styleName}</span> : null}
                        </div>
                        <span className="hidden text-sm text-muted lg:block">{styleName}</span>
                        <span className="flex shrink-0 items-center gap-1 lg:justify-self-start">
                          {isKnown ? <span className="rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-ink">Sabida</span>
                            : full ? <span className="rounded-full bg-gold/25 px-2.5 py-1 text-xs font-bold text-ink tabular-nums">100%</span>
                              : progress ? <span className="rounded-full bg-red/10 px-2.5 py-1 text-xs font-bold text-red-dark tabular-nums">{progress.porcentaje}%</span>
                                : <span className="text-xs font-bold text-muted">Pendiente</span>}
                        </span>
                      </div>
                      <div className={progress && !isKnown ? '' : 'hidden lg:block'}>
                        {progress && !isKnown ? <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true"><div className={`h-full rounded-full ${full ? 'bg-gold' : 'bg-red'}`} style={{ width: `${progress.porcentaje}%` }} /></div> : null}
                      </div>
                      {isKnown ? <span className="hidden lg:block" /> : (
                        <details className="text-sm">
                          <summary className="w-fit cursor-pointer list-none text-xs font-bold text-red-dark">Cambiar avance ›</summary>
                          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Avance en ${name}`}>
                            {[0, 25, 50, 75, 100].map((value) => (
                              <button key={value} className={`min-h-9 rounded-full border px-3 text-xs font-bold tabular-nums ${progress?.porcentaje === value ? 'border-ink bg-ink text-cream' : 'border-line bg-white text-ink'}`} type="button" disabled={busyForm !== null} onClick={() => void saveProgress(formId, value)}>{value}%</button>
                            ))}
                          </div>
                        </details>
                      )}
                    </li>
                  )
                })}
              </ul> : null}
              <ExemptedForms items={exempted} label="Obligatorias eximidas" />
              {isElectives ? <ExemptionNote slot={current} /> : null}
              {isElectives && !block.rows.length ? <p className="m-0 py-2 text-sm text-muted">Todavía no tiene optativas elegidas.</p> : null}
              {isElectives && current && freeSlots(current) > 0 && isAdmin && management ? (
                <button className="mt-1 min-h-10 w-fit text-sm font-bold text-red-dark" type="button" onClick={() => { setNotice(null); setElectivePicker(current) }}>+ Elegir optativa</button>
              ) : null}
            </div>
          )
        })}

        {isAdmin ? <button className="my-3 min-h-10 rounded-full border border-line bg-white px-4 text-sm font-bold text-red-dark" type="button" onClick={() => setPickerOpen(true)}>+ Añadir formas</button> : null}

        <Fold title="Currículum marcial" meta={String(known.length)}>
          {known.length === 0 ? <p className="m-0 text-sm text-muted">Todavía no hay formas registradas como sabidas.</p> : knownGroups.map(([styleName, forms]) => (
            <div key={styleName} className="mb-3 last:mb-0">
              <h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{styleName} · {forms.length}</h3>
              <ul className="m-0 mt-1 list-none p-0 text-sm">
                {forms.map((form) => {
                  // Obligatorias y optativas de sus cinturones (el actual y los superados): se pueden cambiar.
                  const kind = form.cinturon_tipo ?? undefined
                  const slot = kind ? slots.find((item) => String(item.gradeId) === key(form.cinturon_id)) : undefined
                  return (
                    <li key={key(form.id_forma)} className="flex items-center justify-between gap-3 py-1 lg:justify-start lg:gap-6">
                      <span className="flex min-w-0 items-center gap-2 lg:w-96">
                        <BeltMark color={form.cinturon_color} className={`size-3 shrink-0 ring-1 ring-ink/15 ${form.cinturon_nombre ? '' : 'invisible'}`} />
                        <FormName
                          name={form.nombre}
                          onOpen={() => setShownForm({
                            detail: {
                              name: form.nombre,
                              style: form.estilo,
                              description: form.descripcion,
                              belt: form.cinturon_nombre ? { name: form.cinturon_nombre, color: form.cinturon_color, kind: form.cinturon_tipo } : null,
                              note: `Aprendida el ${formatDay(form.fecha_aprendida)}`,
                            },
                            formId: key(form.id_forma),
                            slot,
                            kind,
                            known: true,
                          })}
                        >
                          {form.cinturon_nombre ? <span className="block text-xs text-muted">{form.cinturon_nombre} · {form.cinturon_tipo}</span> : null}
                        </FormName>
                      </span>
                      <time className="shrink-0 text-xs text-muted" dateTime={form.fecha_aprendida}>{formatDay(form.fecha_aprendida)}</time>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <ExemptedForms items={pastExemptions(slots)} label="Eximidas en cinturones anteriores" />
        </Fold>
        <Fold title="Notas del instructor">
          <Notes studentId={studentId} viewerId={user?.userId ?? 0} viewerRole={user?.role ?? 'USER'} isAdmin={isAdmin} />
        </Fold>
        <Fold title="Datos">
          <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-black uppercase tracking-[0.08em] text-muted">Alumno desde</dt><dd className="m-0 mt-0.5 font-bold text-ink">{formatDay(student.fecha_ingreso)}</dd></div>
            <div><dt className="text-xs font-black uppercase tracking-[0.08em] text-muted">Estilo principal</dt><dd className="m-0 mt-0.5 font-bold text-ink">{styleById.get(key(student.id_estilo_principal)) ?? 'Sin estilo'}</dd></div>
            {'correo_electronico' in student ? <div><dt className="text-xs font-black uppercase tracking-[0.08em] text-muted">Correo electrónico</dt><dd className="m-0 mt-0.5 break-all font-bold text-ink">{student.correo_electronico ?? 'Sin indicar'}</dd></div> : null}
            {'fecha_nacimiento' in student ? <div><dt className="text-xs font-black uppercase tracking-[0.08em] text-muted">Fecha de nacimiento</dt><dd className="m-0 mt-0.5 font-bold text-ink">{formatDay(student.fecha_nacimiento)}</dd></div> : null}
          </dl>
        </Fold>
      </PanelCard>

      {editing ? (
        <StudentDataSheet
          student={student}
          styles={data.styles}
          grades={data.grades}
          onClose={() => setEditing(false)}
          onSaved={(message) => { setEditing(false); setNotice(message); setDataVersion((value) => value + 1); setVersion((value) => value + 1) }}
        />
      ) : null}

      {electivePicker ? (
        <ElectivePicker
          title={`Optativa de ${electivePicker.name}`}
          intro={electivePicker.current ? `Optativa del cinturón actual de ${student.nombre}. Contará para su examen.` : `Optativa que hizo ${student.nombre} en ${electivePicker.name}. Quedará como sabida.`}
          actionLabel="Elegir optativa"
          confirmQuestion={(formName) => electivePicker.current ? `¿Poner ${formName} como optativa de ${student.nombre} en ${electivePicker.name}? Contará para su examen.` : `¿Poner ${formName} como la optativa que hizo ${student.nombre} en ${electivePicker.name}? Quedará como sabida en su currículum.`}
          knownLabel="Ya las sabe"
          preferredStyle={styleById.get(studentStyleId)}
          loadCandidates={() => getStudentElectiveCandidates(studentId, electivePicker.gradeId)}
          onClose={() => setElectivePicker(null)}
          onPick={async (formId) => {
            await assignElective(studentId, electivePicker.gradeId, formId)
            setElectivePicker(null)
            setNotice(`Optativa añadida a ${electivePicker.name}.`)
            setVersion((value) => value + 1)
          }}
        />
      ) : null}

      {pickerOpen ? (
        <FormsPicker
          forms={data.forms}
          styles={data.styles}
          studentStyleId={studentStyleId}
          beltOf={beltOf}
          knownIds={knownIds}
          learningIds={new Set([...required.map((row) => key(row.id_forma)), ...currentElectives.map((elective) => String(elective.formId)), ...optionalForms.map((form) => key(form.id_forma))])}
          onShowGaps={management && pastSlots.some((slot) => freeSlots(slot) > 0) ? () => { setPickerOpen(false); showTop() } : undefined}
          onClose={() => setPickerOpen(false)}
          onSave={async (formIds, learnedOn) => {
            const { added } = learnedOn ? await addKnownForms(studentId, formIds, learnedOn) : await addOptionalForms(studentId, formIds)
            setPickerOpen(false)
            const what = added.length === 1 ? 'forma añadida' : 'formas añadidas'
            setNotice(learnedOn ? `${added.length} ${what} a su currículum.` : `${added.length} ${what} para aprender.`)
            setVersion((value) => value + 1)
          }}
        />
      ) : null}

      {exempting ? (
        <ElectivePicker
          title={`Eximir de ${exempting.name}`}
          intro={exempting.slot.current
            ? `${student.nombre} no hará esta forma en ${exempting.slot.name}. A cambio se le pide una optativa más: elige la que la sustituye.`
            : `${student.nombre} no aprendió esta forma en ${exempting.slot.name}: dejará de constar como sabida. A cambio se le pide una optativa más: elige la que la sustituye.`}
          actionLabel="Eximir"
          confirmQuestion={(formName) => `¿Eximir a ${student.nombre} de ${exempting.name} y poner ${formName} en su lugar?`}
          knownLabel="Ya las sabe"
          preferredStyle={styleById.get(studentStyleId)}
          loadCandidates={() => getStudentElectiveCandidates(studentId, exempting.slot.gradeId)}
          leaveGap={{
            label: 'Elegir la sustituta más tarde',
            hint: 'El hueco queda a la vista en su cinturón.',
            confirmQuestion: `¿Eximir a ${student.nombre} de ${exempting.name}? La sustituta queda por elegir.`,
            onPick: () => exempt(null),
          }}
          onClose={() => setExempting(null)}
          onPick={(formId) => exempt(formId)}
        />
      ) : null}

      {shownForm ? (
        <FormSheet form={shownForm.detail} onClose={closeForm}>
          {isAdmin && management ? (
            confirming?.key === `forma-${shownForm.formId}` ? (
              <ConfirmChoice question={confirming.question} confirmLabel={confirming.label} tone={confirming.tone} busy={busyForm !== null} onConfirm={() => void electiveAction(confirming.key, confirming.run, confirming.message).then(() => setShownForm(null))} onCancel={() => setConfirming(null)} />
            ) : formActions(shownForm)
          ) : null}
        </FormSheet>
      ) : null}
    </section>
  )
}
