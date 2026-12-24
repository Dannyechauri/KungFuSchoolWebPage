import { TableHead, tableColumns, tableRowClass } from '../../components/ResponsiveTable'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BackLink } from '../../components/BackLink'
import { ConfirmChoice } from '../../components/ConfirmChoice'
import { PanelCard } from '../../components/PanelCard'
import { Sheet } from '../../components/Sheet'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import {
  getInstructorLoad,
  instructorLoadText,
  addInstructorStyle,
  getInstructorStyles,
  getInstructors,
  getStudents,
  getStyles,
  key,
  removeInstructorStyle,
  updateStudent,
  type InstructorRow,
  type InstructorStyleRow,
  type StudentRow,
  type StyleRow,
} from '../students/studentsApi'
import { Loading } from '../../motion/Loading'

type Data = { instructors: InstructorRow[]; links: InstructorStyleRow[]; styles: StyleRow[]; students: StudentRow[] }

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const chip = (on: boolean) => `min-h-9 rounded-full border px-3 text-xs font-bold ${on ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-muted'}`

/** Hoja de un instructor: estilos que enseña y activo sí/no (desactivar, nunca borrar). */
function InstructorSheet({ instructor, styles, taught, onClose, onSaved }: {
  instructor: InstructorRow
  styles: StyleRow[]
  taught: Set<string>
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [selected, setSelected] = useState(() => new Set(taught))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const instructorId = key(instructor.id_instructor)
  const active = instructor.activo !== false

  function toggle(styleId: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(styleId)) next.delete(styleId)
      else next.add(styleId)
      return next
    })
  }

  async function run(action: () => Promise<unknown>, message: string) {
    setSaving(true)
    setError(null)
    try {
      await action()
      onSaved(message)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  // Antes de desactivarlo, se avisa de lo que quedará «sin instructor» (se puede reasignar luego desde Gestión).
  const [confirmDeactivate, setConfirmDeactivate] = useState<string | null>(null)
  async function askDeactivate() {
    setError(null)
    try {
      const load = instructorLoadText(await getInstructorLoad(key(instructor.id_alumno)))
      setConfirmDeactivate(load
        ? `¿Desactivar a ${instructor.nombre} como instructor? Tiene ${load}: quedarán sin instructor hasta que asignes a otro (lo verás en Gestión).`
        : `¿Desactivar a ${instructor.nombre} como instructor? No tiene clases futuras asignadas.`)
    } catch (loadError) {
      setError(calendarErrorMessage(loadError))
    }
  }

  const added = [...selected].filter((styleId) => !taught.has(styleId))
  const removed = [...taught].filter((styleId) => !selected.has(styleId))

  return (
    <Sheet
      title={instructor.nombre}
      onClose={onClose}
      footer={(
        <>
          <button
            className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50"
            type="button"
            disabled={saving || (!added.length && !removed.length)}
            onClick={() => void run(async () => {
              for (const styleId of added) await addInstructorStyle(instructorId, styleId)
              for (const styleId of removed) await removeInstructorStyle(instructorId, styleId)
            }, 'Estilos guardados.')}
          >
            {saving ? 'Guardando…' : 'Guardar estilos'}
          </button>
          {confirmDeactivate ? (
            <ConfirmChoice
              question={confirmDeactivate}
              confirmLabel="Sí, desactivar"
              tone="leave"
              busy={saving}
              onConfirm={() => void run(() => updateStudent(key(instructor.id_alumno), { es_instructor: false }), `${instructor.nombre} ya no figura como instructor.`)}
              onCancel={() => setConfirmDeactivate(null)}
            />
          ) : (
            <button
              className="min-h-10 text-sm font-bold text-red-dark disabled:opacity-50"
              type="button"
              disabled={saving}
              onClick={() => (active ? void askDeactivate() : void run(() => updateStudent(key(instructor.id_alumno), { es_instructor: true }), `${instructor.nombre} vuelve a ser instructor.`))}
            >
              {active ? 'Desactivar como instructor' : 'Reactivar como instructor'}
            </button>
          )}
        </>
      )}
    >
      <h3 className="m-0 text-xs font-black uppercase tracking-[0.12em] text-muted">Estilos que enseña</h3>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estilos que enseña">
        {styles.map((style) => {
          const styleId = key(style.id_estilo)
          return <button key={styleId} className={chip(selected.has(styleId))} type="button" aria-pressed={selected.has(styleId)} onClick={() => toggle(styleId)}>{style.nombre}</button>
        })}
      </div>
      {active ? <p className="m-0 text-xs text-muted">Desactivarlo no borra nada: deja de salir para asignarle clases, entra en la app como alumno y sus clases futuras quedan sin instructor hasta que asignes a otro. Si lo reactivas, vuelven a ser suyas.</p> : null}
      <Link className="w-fit text-sm font-bold text-red-dark underline" to={`/gestion/alumnos/${key(instructor.id_alumno)}`}>Ver su ficha de alumno</Link>
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
    </Sheet>
  )
}

/** Hoja para elegir un alumno activo y hacerlo instructor (queda unido a su cuenta). */
function NewInstructorSheet({ students, onClose, onSaved }: { students: StudentRow[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<StudentRow | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const term = normalize(query.trim())
  const shown = students.filter((student) => !term || normalize(student.nombre).includes(term)).slice(0, 30)

  async function save() {
    if (!chosen) return
    setSaving(true)
    setError(null)
    try {
      await updateStudent(key(chosen.id_alumno), { es_instructor: true })
      onSaved(`${chosen.nombre} ya es instructor.`)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title="Hacer instructor a un alumno"
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="button" disabled={!chosen || saving} onClick={() => void save()}>{saving ? 'Guardando…' : chosen ? `Hacer instructor a ${chosen.nombre}` : 'Elige un alumno'}</button>}
    >
      <input className="min-h-11 rounded-soft border border-line bg-white px-3 text-base text-ink" type="search" placeholder="Buscar alumno" aria-label="Buscar alumno" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Alumnos que no son instructores">
        {shown.map((student) => {
          const on = chosen === student
          return (
            <li key={key(student.id_alumno)}>
              <button className={`flex min-h-12 w-full items-center gap-3 px-1 text-left text-sm ${on ? 'font-bold text-ink' : 'text-ink'}`} type="button" aria-pressed={on} onClick={() => setChosen(student)}>
                <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-red bg-red' : 'border-line'}`} aria-hidden="true">{on ? <span className="size-2 rounded-full bg-white" /> : null}</span>
                {student.nombre}
              </button>
            </li>
          )
        })}
      </ul>
      {!shown.length ? <p className="m-0 text-sm text-muted">No hay alumnos con ese nombre.</p> : null}
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
    </Sheet>
  )
}

/** Gestión › Instructores (ticket C2): estilos que enseña cada uno, activar/desactivar y añadir desde un alumno. */
const INSTRUCTOR_COLUMNS = 'minmax(12rem,1fr) minmax(0,2fr) 1.5rem'

export function InstructorsPage() {
  const [data, setData] = useState<Data | null>(null)
  const [editing, setEditing] = useState<InstructorRow | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getInstructors(), getInstructorStyles(), getStyles(), getStudents()])
      .then(([instructors, links, styles, students]) => { if (active) { setData({ instructors, links, styles, students }); setError(null) } })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [reload])

  const styleName = useMemo(() => new Map((data?.styles ?? []).map((style) => [key(style.id_estilo), style.nombre])), [data])
  const styles = useMemo(() => [...(data?.styles ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [data])
  const taughtBy = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const link of data?.links ?? []) {
      const id = key(link.id_instructor)
      map.set(id, new Set([...(map.get(id) ?? []), key(link.id_estilo)]))
    }
    return map
  }, [data])
  const sorted = [...(data?.instructors ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const active = sorted.filter((instructor) => instructor.activo !== false)
  const inactive = sorted.filter((instructor) => instructor.activo === false)
  const candidates = (data?.students ?? []).filter((student) => student.activo && !student.es_instructor).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  function row(instructor: InstructorRow) {
    const taught = [...(taughtBy.get(key(instructor.id_instructor)) ?? [])].map((styleId) => styleName.get(styleId) ?? '').filter(Boolean).sort()
    return (
      <li key={key(instructor.id_instructor)}>
        <button className={`flex min-h-14 w-full items-center gap-3 py-2 text-left ${tableRowClass}`} style={tableColumns(INSTRUCTOR_COLUMNS)} type="button" onClick={() => { setNotice(null); setEditing(instructor) }}>
          <span className="min-w-0 flex-1 lg:contents">
            <strong className={`block truncate text-sm ${instructor.activo === false ? 'text-muted' : 'text-ink'}`}>{instructor.nombre}</strong>
            <span className="mt-1 flex flex-wrap gap-1 lg:mt-0">
              {taught.length ? taught.map((name) => <span key={name} className="rounded-full bg-canvas px-2 py-px text-[0.7rem] font-bold text-muted">{name}</span>)
                : <span className="text-xs text-muted">Aún no enseña ningún estilo</span>}
            </span>
          </span>
          <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
        </button>
      </li>
    )
  }

  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 pb-20 lg:mx-0 lg:max-w-4xl lg:pb-0">
      <BackLink to="/gestion" label="Volver a Gestión" />
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Instructores</h1>

      {notice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => setReload((value) => value + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}
      {!data && !error ? <Loading className="m-0 text-sm text-muted">Cargando instructores…</Loading> : null}

      {data ? (
        <PanelCard className="px-4 py-1">
          {active.length ? <TableHead className="pt-3" columns={['Instructor', 'Estilos que enseña', '']} template={INSTRUCTOR_COLUMNS} /> : null}
          {active.length ? <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Lista de instructores">{active.map(row)}</ul>
            : <p className="m-0 py-3 text-sm text-muted">Todavía no hay instructores.</p>}
        </PanelCard>
      ) : null}

      {data ? <button className="min-h-11 justify-self-start rounded-full bg-red px-5 text-sm font-bold text-white" type="button" onClick={() => { setNotice(null); setEditing('new') }}>+ Hacer instructor a un alumno</button> : null}

      {inactive.length ? (
        <details className="rounded-panel border border-line bg-paper px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-muted">Desactivados · {inactive.length}</summary>
          <ul className="m-0 mt-1 list-none divide-y divide-line p-0" aria-label="Instructores desactivados">{inactive.map(row)}</ul>
        </details>
      ) : null}

      {editing === 'new' ? (
        <NewInstructorSheet students={candidates} onClose={() => setEditing(null)} onSaved={(message) => { setEditing(null); setNotice(message); setReload((value) => value + 1) }} />
      ) : editing ? (
        <InstructorSheet
          instructor={editing}
          styles={styles}
          taught={taughtBy.get(key(editing.id_instructor)) ?? new Set()}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); setReload((value) => value + 1) }}
        />
      ) : null}
    </section>
  )
}
