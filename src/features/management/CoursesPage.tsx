import { schoolText } from '../../i18n/i18n'
import { TableHead, tableColumns, tableRowClass } from '../../components/ResponsiveTable'
import { MarkdownField, markdownToPlain } from '../../components/Markdown'
import { useEffect, useState, type FormEvent } from 'react'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { SelectField } from '../../components/SelectField'
import { Sheet } from '../../components/Sheet'
import {
  courseVisibilityLabels,
  createCalendarCourse,
  entityKey,
  getCalendarCourses,
  updateCalendarCourse,
  type CalendarCourse,
  type CoursePayload,
  type CourseVisibility,
} from '../calendar/calendarApi'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { Loading } from '../../motion/Loading'

type Kind = CalendarCourse['tipo_curso']

const inputClass = 'min-h-11 w-full rounded-soft border border-line bg-white px-3 text-ink'
const labelClass = 'grid gap-1.5 text-sm font-bold text-muted'

/** Formulario de un curso, en una hoja. `course` null = curso nuevo. */
function CourseSheet({ course, kind, onClose, onSaved }: { course: CalendarCourse | null; kind: Kind; onClose: () => void; onSaved: (message: string) => void }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const payload: CoursePayload = {
      nombre: String(data.get('nombre')).trim(),
      tema: String(data.get('tema')).trim(),
      descripcion: String(data.get('descripcion') || '').trim() || null,
      tipo_curso: String(data.get('tipo_curso')) as Kind,
      visibilidad: String(data.get('visibilidad') || 'TODOS') as CourseVisibility,
    }
    setSaving(true)
    setError(null)
    try {
      if (course) await updateCalendarCourse(course.id_curso, payload)
      else await createCalendarCourse(payload)
      onSaved(course ? 'Curso actualizado.' : 'Curso creado.')
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={course ? course.nombre : 'Nuevo curso'}
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="submit" form="course-form" disabled={saving}>{saving ? 'Guardando…' : course ? 'Guardar' : 'Crear curso'}</button>}
    >
      <form id="course-form" className="grid gap-3" onSubmit={(event) => void save(event)}>
        <label className={labelClass}>Nombre<input className={inputClass} name="nombre" defaultValue={course?.nombre ?? ''} maxLength={100} required /></label>
        <label className={labelClass}>Tema<input className={inputClass} name="tema" defaultValue={course?.tema ?? ''} maxLength={120} required /></label>
        <label className={labelClass}>Tipo
          <SelectField name="tipo_curso" defaultValue={course?.tipo_curso ?? kind}>
            <option value="HABITUAL">Habitual · se repite cada semana</option>
            <option value="CURSO_ESPECIAL">Curso especial · días sueltos</option>
          </SelectField>
        </label>
        <label className={labelClass}>Quién lo ve
          <SelectField name="visibilidad" defaultValue={course?.visibilidad ?? 'TODOS'}>
            {(Object.keys(courseVisibilityLabels) as CourseVisibility[]).map((value) => <option key={value} value={value}>{courseVisibilityLabels[value]}</option>)}
          </SelectField>
          <small className="font-normal text-muted">Los instructores ven todos los cursos, menos los de «Nadie». La clase siempre sale en el calendario: quien no puede verla completa solo ve el título y la hora. El instructor que la da la ve entera. Quien deje de verla sale de sus clases futuras.</small>
        </label>
        <label className={labelClass}>Descripción<MarkdownField label="Descripción" className={`${inputClass} min-h-24 py-3`} name="descripcion" defaultValue={course?.descripcion ?? ''} maxLength={255} rows={3} /></label>
        {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      </form>
    </Sheet>
  )
}

/** Gestión › Cursos (ticket C2): antes estaba dentro de «Programar clases». */
const COURSE_COLUMNS = 'minmax(12rem,1fr) minmax(0,2.5fr) 1.5rem'

export function CoursesPage() {
  const [courses, setCourses] = useState<CalendarCourse[] | null>(null)
  const [kind, setKind] = useState<Kind>('HABITUAL')
  const [editing, setEditing] = useState<CalendarCourse | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    getCalendarCourses()
      .then((loaded) => { if (active) { setCourses(loaded); setError(null) } })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [reload])

  const all = [...(courses ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const shown = all.filter((course) => course.tipo_curso === kind)
  const count = (value: Kind) => all.filter((course) => course.tipo_curso === value).length

  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 pb-20 lg:mx-0 lg:max-w-4xl lg:pb-0">
      <BackLink to="/gestion" label="Volver a Gestión" />
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Cursos</h1>

      <div className="flex gap-1.5" role="group" aria-label="Tipo de curso">
        {([['HABITUAL', 'Habituales'], ['CURSO_ESPECIAL', 'Especiales']] as const).map(([value, label]) => (
          <button
            key={value}
            className={`min-h-9 rounded-full border px-3 text-xs font-bold ${kind === value ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-muted'}`}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
          >
            {label} · {count(value)}
          </button>
        ))}
      </div>

      {notice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => setReload((value) => value + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}
      {courses === null && !error ? <Loading className="m-0 text-sm text-muted">Cargando cursos…</Loading> : null}

      {courses !== null ? (
        <PanelCard className={`px-4 py-1 ${kind === 'CURSO_ESPECIAL' ? 'border-[#0e9f6e]/60! bg-[#0e9f6e]/10!' : ''}`}>
          {shown.length ? <TableHead className="pt-3" columns={['Curso', 'Tema y descripción', '']} template={COURSE_COLUMNS} /> : null}
          {shown.length === 0 ? <p className="m-0 py-3 text-sm text-muted">Todavía no hay cursos de este tipo.</p> : (
            <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Lista de cursos">
              {shown.map((course) => (
                <li key={entityKey(course.id_curso)}>
                  <button className={`flex min-h-14 w-full items-center gap-3 py-2 text-left text-ink ${tableRowClass}`} style={tableColumns(COURSE_COLUMNS)} type="button" onClick={() => { setNotice(null); setEditing(course) }}>
                    <span className="min-w-0 flex-1 lg:contents">
                      <strong className="flex items-center text-sm"><span className="min-w-0 truncate">{course.nombre}</span>{course.visibilidad && course.visibilidad !== 'TODOS' ? <span className="ml-1.5 shrink-0 rounded-full bg-ink/8 px-1.5 py-px text-[0.65rem] font-bold text-muted">{courseVisibilityLabels[course.visibilidad]}</span> : null}</strong>
                      <small className="block truncate text-xs text-muted">{course.tema}{course.descripcion ? ` · ${markdownToPlain(schoolText(course.descripcion))}` : ''}</small>
                    </span>
                    <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </PanelCard>
      ) : null}

      <button className="min-h-11 justify-self-start rounded-full bg-red px-5 text-sm font-bold text-white" type="button" onClick={() => { setNotice(null); setEditing('new') }}>+ Nuevo curso</button>

      {editing ? (
        <CourseSheet
          course={editing === 'new' ? null : editing}
          kind={kind}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); setReload((value) => value + 1) }}
        />
      ) : null}
    </section>
  )
}
