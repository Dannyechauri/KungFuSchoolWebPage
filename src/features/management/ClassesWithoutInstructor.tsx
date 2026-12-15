import { useEffect, useState, type ReactNode } from 'react'
import { apiRequest } from '../../api/client'
import { entityKey, getCalendarInstructors, updateCalendarEvent, updateRecurringRule, type CalendarInstructor } from '../calendar/calendarApi'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { FOLD_FROM } from './ElectiveRequestsList'
import { currentLocale } from '../../i18n/i18n'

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
const dayFormatter = new Intl.DateTimeFormat(currentLocale(), { weekday: 'short', day: 'numeric', month: 'short' })
const sessionDay = (value: string) => dayFormatter.format(new Date(`${value.slice(0, 10)}T12:00:00`))
const formerLabel = (name: string | null) => (name ? `era de ${name}` : 'su instructor se borró')

/** Lo que se está asignando: un horario habitual (todas sus clases siguientes) o una clase suelta. */
type Target = { kind: 'rule'; id: string } | { kind: 'session'; id: string }
const targetKey = (target: Target) => `${target.kind}-${target.id}`

/**
 * Elegir instructor sin salir de Gestión: la confirmación lleva la lista de instructores activos.
 * Usa los mismos cambios que el editor del calendario (solo cambia el instructor).
 */
function AssignInstructor({ target, label, onDone, onCancel }: { target: Target; label: string; onDone: () => void; onCancel: () => void }) {
  const [instructors, setInstructors] = useState<CalendarInstructor[] | null>(null)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getCalendarInstructors()
      .then((loaded) => {
        if (!active) return
        setInstructors((Array.isArray(loaded) ? loaded : [])
          .filter((instructor) => instructor.activo !== false)
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))
      })
      .catch((loadError: unknown) => { if (active) { setInstructors([]); setError(calendarErrorMessage(loadError)) } })
    return () => { active = false }
  }, [])

  async function assign() {
    const instructorId = Number(chosen)
    if (!instructorId) return
    setBusy(true)
    setError(null)
    try {
      if (target.kind === 'rule') await updateRecurringRule(target.id, { instructorId })
      else await updateCalendarEvent(target.id, { instructorId })
      onDone()
    } catch (assignError) {
      setError(calendarErrorMessage(assignError))
      setBusy(false)
    }
  }

  return (
    <div className="grid w-full gap-2 rounded-soft bg-gold/15 p-3" role="group" aria-label={`Elegir instructor para ${label}`}>
      <p className="m-0 text-sm font-bold text-ink">
        {target.kind === 'rule'
          ? '¿Quién la da? El cambio vale para todas sus clases siguientes.'
          : '¿Quién la da? Le llegará como solicitud y, hasta que la acepte, los alumnos no verán la clase.'}
      </p>
      <select
        className="min-h-11 w-full min-w-0 rounded-soft border border-line bg-white px-3 text-base text-ink"
        aria-label="Instructor"
        value={chosen}
        disabled={busy || !instructors?.length}
        onChange={(event) => setChosen(event.target.value)}
      >
        <option value="" disabled>{instructors === null ? 'Cargando instructores…' : 'Elige un instructor'}</option>
        {(instructors ?? []).map((instructor) => (
          <option key={entityKey(instructor.id_instructor)} value={entityKey(instructor.id_instructor)}>{instructor.nombre}</option>
        ))}
      </select>
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button className="min-h-10 rounded-full bg-red px-4 text-sm font-bold text-white disabled:opacity-50" type="button" disabled={busy || !chosen} onClick={() => void assign()}>
          {busy ? 'Asignando…' : 'Sí, asignar'}
        </button>
        <button className="min-h-10 rounded-full px-4 text-sm font-bold text-muted" type="button" disabled={busy} onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}

/**
 * «Clases sin instructor»: las clases futuras y los horarios habituales de instructores que se han dado
 * de baja o se han desactivado. El instructor nuevo se elige ahí mismo; en un horario habitual, el
 * cambio vale para todas sus clases siguientes. Las sesiones sueltas de un horario que también está en
 * la lista no se repiten.
 */
export function ClassesWithoutInstructor({ data, onChanged }: { data: ClassesWithoutInstructorData; onChanged?: () => void }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const ruleIds = new Set(data.rules.map((rule) => rule.id_horario_recurrente))
  const sessions = data.sessions.filter((session) => !session.id_horario_recurrente || !ruleIds.has(session.id_horario_recurrente))
  const count = data.rules.length + sessions.length
  if (!count) return null
  const expanded = count < FOLD_FROM || open
  const formers = [...new Set([...data.rules, ...sessions].map((item) => item.instructor_anterior ?? 'instructores borrados'))]

  function row(target: Target, curso: string, detail: ReactNode, label: string) {
    const key = targetKey(target)
    return (
      <li key={key} className="flex flex-wrap items-center gap-2 py-2">
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm text-ink">{curso}</strong>
          <small className="block text-xs text-muted">{detail}</small>
        </span>
        {editing === key ? (
          <AssignInstructor target={target} label={label} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); onChanged?.() }} />
        ) : (
          <button className="min-h-9 rounded-full border border-gold bg-white px-3.5 text-xs font-bold text-ink" type="button" aria-label={`Elegir instructor para ${label}`} onClick={() => setEditing(key)}>Elegir instructor</button>
        )}
      </li>
    )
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
          <p className="m-0 text-sm text-muted">Su instructor está de baja, desactivado o se ha borrado. Elige a otro aquí mismo; en un horario habitual, el cambio vale para todas sus clases siguientes.</p>
          <ul className="m-0 list-none divide-y divide-ink/10 p-0">
            {data.rules.map((rule) => row(
              { kind: 'rule', id: rule.id_horario_recurrente },
              rule.curso,
              <>Cada {weekdays[rule.dia_semana] ?? ''} · {rule.hora_inicio}–{rule.hora_fin} · {formerLabel(rule.instructor_anterior)}</>,
              `${rule.curso} de cada ${weekdays[rule.dia_semana] ?? ''}`,
            ))}
            {sessions.map((session) => row(
              { kind: 'session', id: session.id_curso_agendado },
              session.curso,
              <>{sessionDay(session.fecha_hora)} · {session.fecha_hora.slice(11, 16)} · {formerLabel(session.instructor_anterior)}</>,
              `${session.curso} del ${sessionDay(session.fecha_hora)}`,
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
