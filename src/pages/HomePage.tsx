import { Link } from 'react-router'
import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../api/client'
import { BirthdayPanel } from '../components/BirthdayPanel'
import { PanelCard } from '../components/PanelCard'
import { formatActivityDate } from '../data/demoActivities'
import { getCalendarEvents, type CalendarEvent } from '../features/calendar/calendarApi'

type Row = Record<string, unknown>

const upcomingDays = 28

function localDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function HomePage() {
  const [students, setStudents] = useState<Row[]>([])
  const [courses, setCourses] = useState<Row[]>([])
  const [instructors, setInstructors] = useState<Row[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [referenceTime] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    const from = new Date(referenceTime)
    const to = new Date(referenceTime + upcomingDays * 86_400_000)
    void Promise.all([
      apiRequest<Row[]>('/api/database/tables/alumnos/rows?limit=500'),
      apiRequest<Row[]>('/api/database/tables/cursos/rows?limit=500'),
      apiRequest<Row[]>('/api/database/tables/instructores/rows?limit=500'),
      // El calendario devuelve las sesiones del intervalo (incluidas las de horarios
      // habituales); la tabla en bruto solo traía las últimas creadas.
      getCalendarEvents(localDateTime(from), localDateTime(to), null),
    ]).then(([loadedStudents, loadedCourses, loadedInstructors, loadedEvents]) => {
      if (!active) return
      setStudents(loadedStudents)
      setCourses(loadedCourses)
      setInstructors(loadedInstructors)
      setEvents(loadedEvents)
      setLoadError(null)
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'No se pudo cargar el resumen.')
    }).finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [referenceTime])

  const allUpcoming = useMemo(() => events
    .map((event) => ({
      id: String(event.id_curso_agendado),
      date: new Date(event.fecha_hora),
      title: event.curso_nombre,
      topic: event.curso_tema ?? 'Sin tema',
      instructor: event.instructor_nombre ?? 'Sin instructor',
      active: event.activo,
    }))
    .filter((activity) => activity.active && !Number.isNaN(activity.date.getTime()) && activity.date.getTime() >= referenceTime)
    .sort((a, b) => a.date.getTime() - b.date.getTime()), [events, referenceTime])
  const upcomingActivities = allUpcoming.slice(0, 5)
  const summaryItems = [
    { label: 'Alumnos activos', value: String(students.filter((student) => student.activo !== false).length), detail: `${students.length} registrados` },
    { label: 'Instructores', value: String(instructors.filter((instructor) => instructor.activo !== false).length), detail: 'equipo docente activo' },
    { label: 'Cursos', value: String(courses.length), detail: 'en el catálogo' },
    { label: 'Próximas actividades', value: String(allUpcoming.length), detail: `en las próximas ${upcomingDays / 7} semanas` },
  ]
  const nextActivity = upcomingActivities[0]

  return (
    <section className="max-w-6xl">
      <p className="mb-2 text-xs font-black tracking-[0.12em] text-red uppercase">Inicio</p>
      <h1 className="m-0 text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">Resumen de la escuela</h1>
      <p className="mt-4 max-w-2xl text-base leading-7 text-muted">
        Alumnos, equipo y actividades de las próximas semanas.
      </p>

      {isLoading ? <p className="mt-8 text-muted">Cargando resumen…</p> : loadError ? (
        <p className="mt-8 rounded-soft bg-red/10 p-4 text-sm font-bold text-red-dark" role="alert">No se pudo cargar el resumen: {loadError}</p>
      ) : <><div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryItems.map((item) => (
          <PanelCard key={item.label} className="p-5">
            <span className="block text-sm font-bold text-muted">{item.label}</span>
            <strong className="mt-3 block text-4xl leading-none text-ink">{item.value}</strong>
            <small className="mt-3 block text-sm text-muted">{item.detail}</small>
          </PanelCard>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <PanelCard className="p-4 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div>
              <h2 className="m-0 text-xl font-bold text-ink">Próximas actividades</h2>
              <p className="mt-1 text-sm text-muted">Agenda programada para las próximas semanas.</p>
            </div>
            <Link className="font-bold text-red hover:text-red-dark" to="/calendario">
              Ver calendario
            </Link>
          </div>

          {!upcomingActivities.length ? <p className="mt-5 text-sm text-muted">No hay actividades programadas en las próximas {upcomingDays / 7} semanas.</p> : null}
          <ul className="mt-5 grid divide-y divide-line">
            {upcomingActivities.map((activity) => (
              <li key={activity.id} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <strong className="block text-base text-ink">{activity.title}</strong>
                  <span className="mt-1 block text-sm text-muted">{activity.topic} · {activity.instructor}</span>
                </div>
                <time className="shrink-0 text-sm font-bold text-red-dark">{formatActivityDate(activity.date)}</time>
              </li>
            ))}
          </ul>
        </PanelCard>

        <div className="grid content-start gap-5">
          <PanelCard className="flex flex-col justify-between p-6">
            <div>
              <p className="m-0 text-xs font-black tracking-[0.12em] text-red uppercase">Siguiente clase</p>
              <h2 className="mt-3 text-2xl font-bold leading-tight text-ink">{nextActivity?.title ?? 'Sin clases programadas'}</h2>
              {nextActivity ? <p className="mt-3 text-base leading-7 text-muted">{nextActivity.instructor} dirige la próxima sesión del calendario.</p> : null}
            </div>
            <div className="mt-8 border-t border-line pt-4">
              <time className="block text-lg font-bold text-red-dark">{nextActivity ? formatActivityDate(nextActivity.date) : 'Sin actividades'}</time>
              <span className="mt-1 block text-sm text-muted">{nextActivity?.topic}</span>
            </div>
          </PanelCard>
          <BirthdayPanel />
        </div>
      </div></>}
    </section>
  )
}
