import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getCalendarEvents, getCalendarInstructors } from '../calendar/calendarApi'
import { getPendingValidations, getStudents } from '../students/studentsApi'

const pad = (value: number) => String(value).padStart(2, '0')
const localDateTime = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`

/** De lunes 00:00 a domingo 23:59 de la semana de `now`. */
function weekRange(now: Date) {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  end.setHours(23, 59, 0, 0)
  return [localDateTime(start), localDateTime(end)] as const
}

type Numbers = { students: number; instructors: number; classes: number; pending: number }

/** Fila pequeña de números para el Inicio del admin; «por validar» lleva a Gestión. */
export function SchoolNumbers({ now }: { now: Date }) {
  const [numbers, setNumbers] = useState<Numbers | null>(null)

  useEffect(() => {
    let active = true
    const [from, to] = weekRange(now)
    Promise.all([getStudents(), getCalendarInstructors(), getCalendarEvents(from, to, null), getPendingValidations()])
      .then(([students, instructors, events, pending]) => {
        if (!active) return
        setNumbers({
          students: students.filter((student) => student.activo).length,
          instructors: instructors.filter((instructor) => instructor.activo !== false).length,
          classes: events.filter((event) => event.activo).length,
          pending: pending.length,
        })
      })
      // Los números son un extra: si fallan, el resto del Inicio sigue funcionando.
      .catch(() => { if (active) setNumbers(null) })
    return () => { active = false }
  }, [now])

  if (!numbers) return null
  const cell = 'grid min-h-16 content-center rounded-soft border px-1 py-2 text-center no-underline'
  const value = 'block text-xl leading-tight font-bold text-ink tabular-nums'
  const label = 'block text-[0.7rem] leading-tight font-bold text-muted'
  return (
    <div className="grid grid-cols-4 gap-2" aria-label="La escuela en números">
      <div className={`${cell} border-line bg-paper`}><b className={value}>{numbers.students}</b><span className={label}>alumnos</span></div>
      <div className={`${cell} border-line bg-paper`}><b className={value}>{numbers.instructors}</b><span className={label}>instructores</span></div>
      <div className={`${cell} border-line bg-paper`}><b className={value}>{numbers.classes}</b><span className={label}>clases esta semana</span></div>
      <Link className={`${cell} ${numbers.pending ? 'border-transparent bg-gold/20' : 'border-line bg-paper'}`} to="/gestion">
        <b className={value}>{numbers.pending}</b><span className={label}>por validar ›</span>
      </Link>
    </div>
  )
}
