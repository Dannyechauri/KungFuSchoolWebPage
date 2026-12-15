import { useState } from 'react'
import { useNavigate } from 'react-router'
import { apiRequest } from '../../api/client'
import type { CalendarEvent } from '../calendar/calendarApi'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import type { CalendarNavigationState } from '../calendar/calendarNavigation'
import { FOLD_FROM } from './ElectiveRequestsList'

export type SessionWithoutInstructor = {
  id_curso_agendado: string
  id_horario_recurrente: string | null
  curso: string
  fecha_hora: string
  fecha_hora_fin: string
  /** null si ese instructor se ha borrado. */
  instructor_anterior: string | null
}
export type RuleWithoutInstructor = {
  id_horario_recurrente: string
  curso: string
  dia_semana: number
  hora_inicio: string
  hora_fin: string
  instructor_anterior: string | null
}
export type ClassesWithoutInstructorData = { sessions: SessionWithoutInstructor[]; rules: RuleWithoutInstructor[] }

export const getClassesWithoutInstructor = () => apiRequest<ClassesWithoutInstructorData>('/api/database/classes/without-instructor')

const weekdays = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const dayFormatter = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
const sessionDay = (value: string) => dayFormatter.format(new Date(`${value.slice(0, 10)}T12:00:00`))
const formerLabel = (name: string | null) => (name ? `era de ${name}` : 'su instructor se borró')

/**
 * «Clases sin instructor»: las clases futuras y los horarios habituales de instructores que se han dado
 * de baja o se han desactivado. Cada una se abre en el calendario para elegir a otro; en un horario
 * habitual, el cambio vale para todas sus clases siguientes. Las sesiones sueltas de un horario que
 * también está en la lista no se repiten.
 */
export function ClassesWithoutInstructor({ data }: { data: ClassesWithoutInstructorData }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ruleIds = new Set(data.rules.map((rule) => rule.id_horario_recurrente))
  const sessions = data.sessions.filter((session) => !session.id_horario_recurrente || !ruleIds.has(session.id_horario_recurrente))
  const count = data.rules.length + sessions.length
  if (!count) return null
  const expanded = count < FOLD_FROM || open
  const formers = [...new Set([...data.rules, ...sessions].map((item) => item.instructor_anterior ?? 'instructores borrados'))]

  async function openSession(session: SessionWithoutInstructor) {
    setError(null)
    try {
      // El editor necesita la clase completa: se pide la de ese día.
      const day = session.fecha_hora.slice(0, 10)
      const events = await apiRequest<CalendarEvent[]>(`/api/calendar/events?from=${day}T00:00&to=${day}T23:59`)
      const event = events.find((item) => String(item.id_curso_agendado) === session.id_curso_agendado)
      if (!event) throw new Error('No se encontró la clase en el calendario.')
      navigate('/calendario/gestionar', { state: { returnTo: '/gestion', editEvent: event } satisfies CalendarNavigationState })
    } catch (openError) {
      setError(calendarErrorMessage(openError))
    }
  }

  const title = <h2 id="without-instructor-title" className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Clases sin instructor · {count}</h2>
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-1 rounded-soft border border-gold/50 bg-gold/15 px-4 py-3" aria-labelledby="without-instructor-title">
      {count >= FOLD_FROM ? (
        <button className="flex min-h-10 items-center gap-3 text-left" type="button" aria-expanded={expanded} onClick={() => setOpen((value) => !value)}>
          <span className="min-w-0 flex-1">
            {title}
            {!expanded ? <small className="block truncate text-xs text-muted">Eran de {formers.join(', ')}</small> : null}
          </span>
          <span className={`text-xl leading-none text-muted transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true">›</span>
        </button>
      ) : title}
      {expanded ? (
        <>
          <p className="m-0 text-sm text-muted">Su instructor está de baja, desactivado o se ha borrado. Ábrelas y elige a otro; en un horario habitual, el cambio vale para todas sus clases siguientes.</p>
          {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
          <ul className="m-0 list-none divide-y divide-ink/10 p-0">
            {data.rules.map((rule) => (
              <li key={`rule-${rule.id_horario_recurrente}`} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm text-ink">{rule.curso}</strong>
                  <small className="block text-xs text-muted">Cada {weekdays[rule.dia_semana] ?? ''} · {rule.hora_inicio}–{rule.hora_fin} · {formerLabel(rule.instructor_anterior)}</small>
                </span>
                <button className="min-h-9 rounded-full border border-gold bg-white px-3.5 text-xs font-bold text-ink" type="button" aria-label={`Elegir instructor para ${rule.curso} de cada ${weekdays[rule.dia_semana] ?? ''}`} onClick={() => navigate('/calendario/gestionar', { state: { returnTo: '/gestion', editRuleId: rule.id_horario_recurrente } satisfies CalendarNavigationState })}>Elegir instructor</button>
              </li>
            ))}
            {sessions.map((session) => (
              <li key={`session-${session.id_curso_agendado}`} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm text-ink">{session.curso}</strong>
                  <small className="block text-xs text-muted">{sessionDay(session.fecha_hora)} · {session.fecha_hora.slice(11, 16)} · {formerLabel(session.instructor_anterior)}</small>
                </span>
                <button className="min-h-9 rounded-full border border-gold bg-white px-3.5 text-xs font-bold text-ink" type="button" aria-label={`Elegir instructor para ${session.curso} del ${sessionDay(session.fecha_hora)}`} onClick={() => void openSession(session)}>Elegir instructor</button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
