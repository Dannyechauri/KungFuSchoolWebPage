import { useEffect, useState } from 'react'
import {
  getEventParticipants,
  joinCalendarEvent,
  leaveCalendarEvent,
  type CalendarEvent,
  type EventParticipant,
  type ParticipationRole,
  type ParticipationScope,
} from './calendarApi'
import { calendarErrorMessage } from './calendarErrors'
import { formatCalendarDate } from './calendarDate'
import { joinQuestion, leaveQuestion } from './calendarDisplay'
import { ConfirmChoice } from '../../components/ConfirmChoice'

const buttonClass = 'min-h-10 rounded-full px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50'
const roleLabels: Record<ParticipationRole, string> = { ALUMNO: 'alumno', INSTRUCTOR: 'instructor' }

type Props = {
  event: CalendarEvent
  canParticipate: boolean
  canChooseInstructorRole: boolean
  /** La cuenta actual es la del instructor titular: ya participa, no puede apuntarse. */
  isTitular?: boolean
  canSeeParticipants: boolean
  hasStarted: boolean
  onChanged: () => void
}

function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

function seatsSummary(event: CalendarEvent) {
  if (!event.asistentes) {
    if (event.completo) return 'No quedan plazas'
    return event.limite_participantes === null ? 'Sin límite de plazas' : 'Quedan plazas libres'
  }
  if (event.limite_participantes === null && event.asistentes.alumnos === 0) return 'Aún no hay nadie apuntado'
  return event.limite_participantes === null
    ? `${plural(event.asistentes.alumnos, 'alumno apuntado', 'alumnos apuntados')} · sin límite`
    : `${event.asistentes.alumnos} de ${event.limite_participantes} plazas ocupadas`
}

/** Selector de dos opciones con el mismo estilo que Lista · Semana · Mes. */
function Choice<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-canvas p-1" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          className={`min-h-10 rounded-full px-3 text-sm font-bold ${value === option.value ? 'bg-red text-white' : 'text-muted'}`}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function EventParticipation({ event, canParticipate, canChooseInstructorRole, isTitular = false, canSeeParticipants, hasStarted, onChanged }: Props) {
  const recurring = event.id_horario_recurrente !== null
  const [scope, setScope] = useState<ParticipationScope>('occurrence')
  const [role, setRole] = useState<ParticipationRole>('ALUMNO')
  const [busy, setBusy] = useState(false)
  // Antes de apuntarse o de decir que no va, se pregunta (ticket R).
  const [confirming, setConfirming] = useState<{ kind: 'join' } | { kind: 'leave'; scope: ParticipationScope } | null>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [participants, setParticipants] = useState<EventParticipant[] | null>(null)
  const [participantsError, setParticipantsError] = useState<string | null>(null)
  const countsKey = JSON.stringify([event.id_curso_agendado, event.asistentes])

  useEffect(() => {
    if (!canSeeParticipants) return
    let active = true
    getEventParticipants(event.id_curso_agendado)
      .then((loaded) => { if (active) { setParticipants(loaded); setParticipantsError(null) } })
      .catch((error: unknown) => { if (active) setParticipantsError(calendarErrorMessage(error)) })
    return () => { active = false }
  }, [canSeeParticipants, event.id_curso_agendado, countsKey])

  const seatBlocked = role === 'ALUMNO' && scope === 'occurrence' && event.completo
  const editable = canParticipate && event.activo && !hasStarted

  async function join() {
    setConfirming(null)
    setBusy(true)
    setMessage(null)
    try {
      const result = await joinCalendarEvent(event.id_curso_agendado, recurring ? scope : 'occurrence', role)
      const skipped = result.skipped.map((date) => formatCalendarDate(date, { day: 'numeric', month: 'short' }))
      const text = scope === 'series' && recurring
        ? `Te has apuntado a ${plural(result.joined.length, 'fecha', 'fechas')} de la serie.${skipped.length ? ` Sin plaza: ${skipped.join(', ').replace(/\.$/u, '')}.` : ''}`
        : `Te has apuntado como ${roleLabels[role]}.`
      setMessage({ tone: 'ok', text })
      onChanged()
    } catch (error) {
      setMessage({ tone: 'error', text: calendarErrorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  async function leave(leaveScope: ParticipationScope) {
    setConfirming(null)
    setBusy(true)
    setMessage(null)
    try {
      await leaveCalendarEvent(event.id_curso_agendado, leaveScope)
      setMessage({ tone: 'ok', text: leaveScope === 'series' ? 'Te has quitado de la serie desde este día.' : 'Te has quitado de este día.' })
      onChanged()
    } catch (error) {
      setMessage({ tone: 'error', text: calendarErrorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  const mine = event.mi_participacion
  const weekday = formatCalendarDate(event.fecha_hora.slice(0, 10), { weekday: 'long' })
  const everyWeek = `Todos los ${weekday}${weekday.endsWith('s') ? '' : 's'}`
  const fill = event.asistentes && event.limite_participantes
    ? Math.min(100, Math.round((event.asistentes.alumnos / event.limite_participantes) * 100))
    : null

  return (
    <section className="grid gap-4 rounded-soft border border-line bg-paper p-4" aria-labelledby="event-participants-title">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 id="event-participants-title" className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Plazas</h3>
          {event.completo ? <span className="rounded-full bg-red/10 px-3 py-1 text-xs font-bold text-red-dark">Completa</span> : null}
        </div>
        <p className="m-0 text-lg font-bold text-ink">{seatsSummary(event)}</p>
        {fill !== null ? (
          <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className={`h-full rounded-full ${event.completo ? 'bg-red' : 'bg-gold'}`} style={{ width: `${fill}%` }} />
          </div>
        ) : null}
        {event.asistentes && event.asistentes.instructores > 0 ? <p className="m-0 text-sm text-muted">Y {plural(event.asistentes.instructores, 'instructor', 'instructores')} de apoyo.</p> : null}
        {canSeeParticipants && !event.mostrar_asistentes ? <p className="m-0 text-xs text-muted">Los alumnos no ven el número de asistentes de esta actividad.</p> : null}
      </div>

      {canParticipate && mine ? (
        <p className="m-0 rounded-soft bg-green-100 p-3 font-bold text-green-800">
          ✓ Vas a esta clase{mine.rol === 'INSTRUCTOR' ? ' como instructor' : ''}{recurring ? (mine.serie ? ` · ${everyWeek.toLowerCase()}` : ' · solo este día') : ''}
        </p>
      ) : null}

      {editable && mine && confirming?.kind === 'leave' ? (
        <ConfirmChoice
          question={leaveQuestion(event, confirming.scope)}
          confirmLabel={confirming.scope === 'series' ? 'Dejar la serie' : 'No voy'}
          tone="leave"
          busy={busy}
          onConfirm={() => void leave(confirming.scope)}
          onCancel={() => setConfirming(null)}
        />
      ) : editable && mine ? (
        <div className="flex flex-wrap gap-2">
          <button className={`${buttonClass} border border-line bg-white text-red-dark`} type="button" disabled={busy} onClick={() => setConfirming({ kind: 'leave', scope: 'occurrence' })}>
            {recurring ? 'No puedo ir este día' : 'No puedo ir'}
          </button>
          {recurring && mine.serie ? (
            <button className={`${buttonClass} text-muted underline`} type="button" disabled={busy} onClick={() => setConfirming({ kind: 'leave', scope: 'series' })}>
              Dejar la serie
            </button>
          ) : null}
        </div>
      ) : null}

      {editable && !mine ? (
        <div className="grid gap-3">
          {recurring ? (
            <Choice label="¿A qué te apuntas?" value={scope} onChange={setScope} options={[{ value: 'occurrence', label: 'Solo este día' }, { value: 'series', label: everyWeek }]} />
          ) : null}
          {canChooseInstructorRole && !isTitular ? (
            <Choice label="Participar como" value={role} onChange={setRole} options={[{ value: 'ALUMNO', label: 'Como alumno' }, { value: 'INSTRUCTOR', label: 'Como instructor' }]} />
          ) : null}
          {confirming?.kind === 'join' ? (
            <ConfirmChoice
              question={joinQuestion(event, recurring ? scope : 'occurrence')}
              confirmLabel="Sí, me apunto"
              busy={busy}
              onConfirm={() => void join()}
              onCancel={() => setConfirming(null)}
            />
          ) : (
            <button className="min-h-12 w-full rounded-full bg-red text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={busy || seatBlocked || isTitular} onClick={() => setConfirming({ kind: 'join' })}>
              Apuntarme
            </button>
          )}
          {isTitular ? <p className="m-0 text-xs text-muted">Eres el instructor titular de esta actividad, así que ya participas en ella.</p> : null}
          {seatBlocked ? <p className="m-0 text-xs text-muted">No quedan plazas de alumno en este día.</p> : null}
        </div>
      ) : null}

      {canParticipate && hasStarted && event.activo ? <p className="m-0 text-xs text-muted">La clase ya ha empezado; no se puede cambiar la asistencia.</p> : null}
      {message ? <p className={`m-0 text-sm font-semibold ${message.tone === 'ok' ? 'text-green-800' : 'text-red-dark'}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}

      {canSeeParticipants ? (
        <div className="border-t border-line pt-3">
          <h4 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Quién viene</h4>
          {participantsError ? <p className="m-0 mt-2 text-sm text-red-dark">{participantsError}</p> : null}
          {participants && participants.length === 0 ? <p className="m-0 mt-2 text-sm text-muted">Todavía no hay nadie apuntado.</p> : null}
          {participants && participants.length > 0 ? (
            <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-sm">
              {participants.map((participant) => (
                <li key={String(participant.id_alumno)} className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-ink">{participant.nombre}</span>
                  <span className="text-muted">{participant.rol === 'INSTRUCTOR' ? 'Instructor' : 'Alumno'}{participant.serie ? ' · serie' : ''}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
