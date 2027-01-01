import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { PanelCard } from '../../components/PanelCard'
import { BeltIcon, CoursesIcon, GateIcon, StudentsIcon, TableIcon, TeacherIcon, EncyclopediaIcon } from '../../components/WushuIcons'
import { getCalendarCourses, getCalendarRooms, type CalendarCourse, type CalendarRoom } from '../calendar/calendarApi'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { getExamReady, getForms, getInstructors, getStudents, getStyles, type ExamReady, type FormRow, type InstructorRow, type StudentRow, type StyleRow } from '../students/studentsApi'
import { getPendingElectiveRequests, type PendingElectiveRequest } from '../students/electivesApi'
import { ClassesWithoutInstructor, getClassesWithoutInstructor, type ClassesWithoutInstructorData } from './ClassesWithoutInstructor'
import { ElectiveRequestsList } from './ElectiveRequestsList'
import { getSchoolTexts } from './translationsApi'
import { ExamReadyList } from './ExamReadyList'

type Task = { to: string; icon: ReactNode; label: string; detail: string }

function TaskRow({ task, advanced = false }: { task: Task; advanced?: boolean }) {
  return (
    <li>
      <Link className={`flex min-h-16 items-center gap-3 py-2.5 text-ink no-underline ${advanced ? 'opacity-80' : ''} ${advanced ? '' : 'lg:h-full lg:rounded-panel lg:border lg:border-line lg:bg-paper lg:p-4 lg:shadow-panel lg:transition-colors lg:hover:border-gold'}`} to={task.to}>
        <span className="grid size-10 shrink-0 place-items-center rounded-soft bg-canvas text-red [&>svg]:size-6" aria-hidden="true">{task.icon}</span>
        <span className="min-w-0 flex-1">
          <strong className="block text-base">{task.label}</strong>
          <small className={`block truncate text-sm text-muted ${advanced ? '' : 'lg:whitespace-normal'}`}>{task.detail}</small>
        </span>
        <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
      </Link>
    </li>
  )
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** «Gestión» del admin (ticket C2): lo pendiente arriba y, debajo, las tareas del día a día en vez de las tablas. */
export function ManagementPage() {
  const [data, setData] = useState<{ students: StudentRow[]; instructors: InstructorRow[]; courses: CalendarCourse[]; rooms: CalendarRoom[]; styles: StyleRow[]; forms: FormRow[] } | null>(null)
  const [ready, setReady] = useState<ExamReady[]>([])
  const [requests, setRequests] = useState<PendingElectiveRequest[]>([])
  const [withoutInstructor, setWithoutInstructor] = useState<ClassesWithoutInstructorData>({ sessions: [], rules: [] })
  // Textos de la escuela que aún no están en catalán (null: no se sabe).
  const [untranslated, setUntranslated] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getStudents(), getInstructors(), getCalendarCourses(), getCalendarRooms(), getExamReady(), getStyles(), getForms()])
      .then(([students, instructors, courses, rooms, loadedReady, styles, forms]) => {
        if (!active) return
        setData({ students, instructors, courses, rooms, styles, forms })
        setReady(loadedReady)
        setError(null)
      })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    // Las peticiones de optativas son un extra: si fallan, Gestión se ve igual.
    getPendingElectiveRequests().then((loaded) => { if (active) setRequests(Array.isArray(loaded) ? loaded : []) }).catch(() => undefined)
    getSchoolTexts('ca').then((loaded) => { if (active && Array.isArray(loaded)) setUntranslated(loaded.filter((item) => item.text === null).length) }).catch(() => undefined)
    getClassesWithoutInstructor().then((loaded) => { if (active && Array.isArray(loaded?.sessions) && Array.isArray(loaded?.rules)) setWithoutInstructor(loaded) }).catch(() => undefined)
    return () => { active = false }
  }, [reload])

  const activeStudents = data?.students.filter((student) => student.activo).length ?? 0
  const formerStudents = (data?.students.length ?? 0) - activeStudents
  const activeInstructors = data?.instructors.filter((instructor) => instructor.activo !== false).length ?? 0
  const regular = data?.courses.filter((course) => course.tipo_curso === 'HABITUAL').length ?? 0
  const special = (data?.courses.length ?? 0) - regular
  const activeRooms = data?.rooms.filter((room) => room.activo).length ?? 0
  const tasks: Task[] = [
    { to: '/gestion/alumnos', icon: <StudentsIcon />, label: 'Alumnos', detail: data ? `${plural(activeStudents, 'activo', 'activos')}${formerStudents ? ` · ${plural(formerStudents, 'antiguo', 'antiguos')}` : ''} · datos, grado y formas` : 'datos, grado y formas' },
    { to: '/gestion/instructores', icon: <TeacherIcon />, label: 'Instructores', detail: data ? `${plural(activeInstructors, 'activo', 'activos')} · estilos que enseñan` : 'estilos que enseñan' },
    { to: '/gestion/cursos', icon: <CoursesIcon />, label: 'Cursos', detail: data ? `${plural(regular, 'habitual', 'habituales')} · ${plural(special, 'especial', 'especiales')}` : 'habituales y especiales' },
    { to: '/gestion/salas', icon: <GateIcon />, label: 'Salas', detail: data ? plural(activeRooms, 'activa', 'activas') : 'dónde se dan las clases' },
    { to: '/gestion/grados', icon: <BeltIcon />, label: 'Grados y formas', detail: data ? `${plural(data.styles.length, 'estilo', 'estilos')} · ${plural(data.forms.length, 'forma', 'formas')}` : 'formas de cada cinturón' },
    { to: '/gestion/traducciones', icon: <EncyclopediaIcon />, label: 'Traducciones', detail: untranslated === 0 ? 'todo en catalán' : untranslated ? `${untranslated} por traducir` : 'la escuela, en catalán' },
  ]

  return (
    // En el ordenador, las secciones en cuadrícula de tarjetas (más ancho); en el móvil, lista.
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 lg:mx-0 lg:max-w-5xl">
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Gestión</h1>

      <ExamReadyList items={ready} base="/gestion/alumnos" />
      <ElectiveRequestsList items={requests} base="/gestion/alumnos" onChanged={() => setReload((value) => value + 1)} />
      <ClassesWithoutInstructor data={withoutInstructor} onChanged={() => setReload((value) => value + 1)} />

      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => setReload((value) => value + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}

      <PanelCard className="px-4 py-1 lg:border-0! lg:bg-transparent! lg:p-0! lg:shadow-none!">
        <ul className="m-0 list-none divide-y divide-line p-0 lg:grid lg:grid-cols-3 lg:gap-3 lg:divide-y-0" aria-label="Tareas de gestión">
          {tasks.map((task) => <TaskRow key={task.to} task={task} />)}
        </ul>
      </PanelCard>

      <PanelCard className="px-4 py-1 lg:max-w-md">
        <ul className="m-0 list-none p-0">
          <TaskRow task={{ to: '/datos', icon: <TableIcon />, label: 'Modo avanzado', detail: 'para cambios poco habituales' }} advanced />
        </ul>
      </PanelCard>
    </section>
  )
}
