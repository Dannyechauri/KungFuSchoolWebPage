import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PanelCard } from '../../components/PanelCard'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { beltSwatch } from './belt'
import {
  addKnownForms,
  getGrades,
  getPendingValidations,
  getStudents,
  getStyles,
  key,
  todayKey,
  type GradeRow,
  type PendingValidation,
  type StudentRow,
  type StyleRow,
} from './studentsApi'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Formas al 100 % pendientes de validar (solo admin). «Validar» las pasa a sabidas. */
function PendingValidations({ items, onValidated }: { items: PendingValidation[]; onValidated: (item: PendingValidation) => void }) {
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
              <small className="block truncate text-xs text-muted">{item.forma} · {item.estilo} · al 100 %</small>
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

/**
 * «Alumnos» (instructor) y «Gestión» (admin): una línea por alumno con el color de su cinturón,
 * buscador y filtro por estilo. En Gestión, arriba, las formas para validar; abajo, el modo avanzado.
 */
export function StudentsPage({ management = false }: { management?: boolean }) {
  const [students, setStudents] = useState<StudentRow[] | null>(null)
  const [grades, setGrades] = useState<GradeRow[]>([])
  const [styles, setStyles] = useState<StyleRow[]>([])
  const [pending, setPending] = useState<PendingValidation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [styleId, setStyleId] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getStudents(), getGrades(), getStyles(), management ? getPendingValidations() : Promise.resolve([])])
      .then(([loadedStudents, loadedGrades, loadedStyles, loadedPending]) => {
        if (!active) return
        setStudents(loadedStudents)
        setGrades(loadedGrades)
        setStyles(loadedStyles)
        setPending(loadedPending)
        setError(null)
      })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [management, reload])

  const gradeById = useMemo(() => new Map(grades.map((grade) => [key(grade.id_grado), grade])), [grades])
  const styleById = useMemo(() => new Map(styles.map((style) => [key(style.id_estilo), style])), [styles])
  const studentStyle = (student: StudentRow) => {
    const grade = gradeById.get(key(student.id_grado))
    return key(grade?.id_estilo ?? student.id_estilo_principal)
  }
  const pendingByStudent = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of pending) counts.set(item.id_alumno, (counts.get(item.id_alumno) ?? 0) + 1)
    return counts
  }, [pending])

  const active = useMemo(() => (students ?? [])
    .filter((student) => student.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [students])
  const stylesInUse = styles
    .map((style) => ({ style, count: active.filter((student) => studentStyle(student) === key(style.id_estilo)).length }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
  const term = normalize(query.trim())
  const shown = active.filter((student) => (!styleId || studentStyle(student) === styleId) && (!term || normalize(student.nombre).includes(term)))
  const base = management ? '/gestion/alumnos' : '/alumnos'

  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 lg:mx-0">
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{management ? 'Gestión' : 'Alumnos'}</h1>

      {management ? <PendingValidations items={pending} onValidated={(item) => setPending((current) => current.filter((row) => row !== item))} /> : null}

      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => setReload((value) => value + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {management ? <h2 className="m-0 text-xs font-black uppercase tracking-[0.12em] text-muted">Alumnos</h2> : null}
        <label className="sr-only" htmlFor="students-search">Buscar alumno</label>
        <input
          id="students-search"
          className="min-h-11 rounded-soft border border-line bg-white px-3 text-base text-ink"
          type="search"
          placeholder="Buscar alumno"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filtrar por estilo">
          {[{ id: null, label: `Todos · ${active.length}` }, ...stylesInUse.map(({ style, count }) => ({ id: key(style.id_estilo), label: `${style.nombre} · ${count}` }))].map((option) => (
            <button
              key={option.id ?? 'todos'}
              className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold ${styleId === option.id ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-muted'}`}
              type="button"
              aria-pressed={styleId === option.id}
              onClick={() => setStyleId(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {students === null && !error ? <p className="m-0 text-sm text-muted">Cargando alumnos…</p> : null}
      {students !== null ? (
        <PanelCard className="px-4 py-1">
          {shown.length === 0 ? <p className="m-0 py-3 text-sm text-muted">No hay alumnos con ese nombre o estilo.</p> : (
            <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Lista de alumnos">
              {shown.map((student) => {
                const grade = gradeById.get(key(student.id_grado))
                const swatch = beltSwatch(grade?.color_cinturon)
                const style = styleById.get(studentStyle(student))
                const toValidate = pendingByStudent.get(key(student.id_alumno)) ?? 0
                return (
                  <li key={key(student.id_alumno)}>
                    <Link className="flex min-h-14 items-center gap-3 py-2 text-ink no-underline" to={`${base}/${key(student.id_alumno)}`}>
                      <span className="size-3.5 shrink-0 rounded-full ring-1 ring-ink/15" style={{ background: swatch ?? 'transparent' }} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm">{student.nombre}{student.es_instructor ? <span className="ml-1.5 rounded-full bg-ink/8 px-1.5 py-px text-[0.65rem] font-bold text-muted">Instructor</span> : null}</strong>
                        <small className="block truncate text-xs text-muted">
                          {grade ? grade.nombre : 'Sin grado'}{style ? ` · ${style.nombre}` : ''}{toValidate ? ` · ${toValidate} por validar` : ''}
                        </small>
                      </span>
                      <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </PanelCard>
      ) : null}

      {management ? (
        <Link className="justify-self-start text-sm font-bold text-muted underline" to="/datos">Modo avanzado · todas las tablas</Link>
      ) : null}
    </section>
  )
}
