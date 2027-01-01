import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { useAuth } from '../auth/useAuth'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { ExamReadyList } from '../management/ExamReadyList'
import { beltAndStyle } from './belt'
import { BeltMark } from './BeltMark'
import {
  getGrades,
  getExamReady,
  getStudents,
  getStyles,
  key,
  type GradeRow,
  type ExamReady,
  type StudentRow,
  type StyleRow,
} from './studentsApi'
import { Loading } from '../../motion/Loading'

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * «Alumnos» (instructor) y «Gestión» (admin): una línea por alumno con el color de su cinturón,
 * buscador y filtro por estilo. Marca a los listos para examen (y el instructor los ve arriba).
 */
export function StudentsPage({ management = false, selectedId, split = false }: { management?: boolean; selectedId?: string; split?: boolean }) {
  const { user } = useAuth()
  const [students, setStudents] = useState<StudentRow[] | null>(null)
  const [grades, setGrades] = useState<GradeRow[]>([])
  const [styles, setStyles] = useState<StyleRow[]>([])
  const [ready, setReady] = useState<ExamReady[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [styleId, setStyleId] = useState<string | null>(null)
  // Solo en Gestión: ver a los dados de baja («Antiguos») en vez de a los activos.
  const [former, setFormer] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getStudents(), getGrades(), getStyles(), getExamReady().catch(() => [] as ExamReady[])])
      .then(([loadedStudents, loadedGrades, loadedStyles, loadedReady]) => {
        if (!active) return
        setStudents(loadedStudents)
        setGrades(loadedGrades)
        setStyles(loadedStyles)
        setReady(loadedReady)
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
  const readyById = useMemo(() => new Map(ready.map((item) => [item.id_alumno, item.grado_siguiente])), [ready])

  const active = useMemo(() => (students ?? [])
    .filter((student) => student.activo !== former)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [students, former])
  const formerCount = (students ?? []).filter((student) => !student.activo).length
  const stylesInUse = styles
    .map((style) => ({ style, count: active.filter((student) => studentStyle(student) === key(style.id_estilo)).length }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
  const term = normalize(query.trim())
  const shown = active.filter((student) => (!styleId || studentStyle(student) === styleId) && (!term || normalize(student.nombre).includes(term)))
  const base = management ? '/gestion/alumnos' : '/alumnos'

  return (
    <section className={`mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 lg:mx-0 ${management ? 'pb-20 lg:pb-0' : ''}`}>
      {management ? <BackLink to="/gestion" label="Volver a Gestión" /> : null}
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Alumnos</h1>

      {/* El instructor también es alumno: su ficha, la primera (ticket C3). */}
      {!management && user?.studentId ? (() => {
        const me = (students ?? []).find((student) => key(student.id_alumno) === key(user.studentId))
        const myGrade = me ? gradeById.get(key(me.id_grado)) : undefined
        return (
          <Link className="flex min-h-14 items-center gap-3 rounded-soft bg-gold/15 px-4 py-2 text-ink no-underline" to="/mi-ficha">
            <BeltMark color={myGrade?.color_cinturon} className="size-4 ring-1 ring-ink/15" />
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm">Tu ficha{me ? ` · ${me.nombre}` : ''}</strong>
              <small className="block truncate text-xs text-muted">{myGrade ? `${myGrade.nombre} · ` : ''}tus formas y avisos</small>
            </span>
            <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
          </Link>
        )
      })() : null}

      {/* El admin los tiene arriba en Gestión; el instructor, aquí. */}
      {!management ? <ExamReadyList items={ready} base={base} /> : null}

      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => setReload((value) => value + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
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
          {management && (formerCount || former) ? (
            <button
              className={`min-h-9 shrink-0 rounded-full border border-dashed px-3 text-xs font-bold ${former ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-muted'}`}
              type="button"
              aria-pressed={former}
              onClick={() => { setFormer((value) => !value); setStyleId(null) }}
            >
              Antiguos · {formerCount}
            </button>
          ) : null}
        </div>
      </div>

      {students === null && !error ? <Loading className="m-0 text-sm text-muted">Cargando alumnos…</Loading> : null}
      {students !== null ? (
        <PanelCard className="px-4 py-1">
          {shown.length === 0 ? <p className="m-0 py-3 text-sm text-muted">{former && !formerCount ? 'No hay alumnos dados de baja.' : 'No hay alumnos con ese nombre o estilo.'}</p> : (
            <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Lista de alumnos">
              {shown.map((student) => {
                const grade = gradeById.get(key(student.id_grado))
                const style = styleById.get(studentStyle(student))
                const examNext = readyById.get(key(student.id_alumno))
                return (
                  <li key={key(student.id_alumno)}>
                    <Link className={`flex min-h-14 items-center gap-3 py-2 text-ink no-underline ${selectedId === key(student.id_alumno) ? '-mx-2 rounded-soft bg-gold/15 px-2' : ''}`} to={`${base}/${key(student.id_alumno)}`} replace={split} aria-current={selectedId === key(student.id_alumno) ? 'page' : undefined}>
                      <BeltMark color={grade?.color_cinturon} className={`size-4 ring-1 ring-ink/15 ${grade ? '' : 'invisible'}`} />
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm">{student.nombre}{student.es_instructor ? <span className="ml-1.5 rounded-full bg-ink/8 px-1.5 py-px text-[0.65rem] font-bold text-muted">Instructor</span> : null}{management && student.es_wushu === false ? <span className="ml-1.5 rounded-full bg-ink/8 px-1.5 py-px text-[0.65rem] font-bold text-muted">No wushu</span> : null}</strong>
                        <small className="block truncate text-xs text-muted">
                          {beltAndStyle(grade?.nombre, style?.nombre) || 'Sin grado'}
                        </small>
                        {examNext ? <small className="mt-0.5 inline-block rounded-full bg-gold/25 px-2 py-px text-[0.7rem] font-bold text-ink">Listo para examen · {examNext}</small> : null}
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

    </section>
  )
}
