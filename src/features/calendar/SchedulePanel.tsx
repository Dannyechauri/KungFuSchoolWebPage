import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { canManageSchoolData } from '../auth/permissions'
import {
  createCalendarEvent,
  createRecurringRules,
  getCalendarCourses,
  getCalendarInstructors,
  type CalendarCourse,
  type CalendarInstructor,
  type CalendarRoom,
  type EventPayload,
  type RecurringPayload,
} from './calendarApi'
import { calendarErrorMessage } from './calendarErrors'
import { ScheduleForm, type ScheduleDraft, type ScheduleFormTarget } from './ScheduleForm'

/**
 * Programar una clase sin salir del calendario (ticket B2, solo en el ordenador): un panel al lado
 * con el formulario corto. «Se repite cada semana» cambia entre clase suelta y horario semanal.
 */
export function SchedulePanel({ date, startTime, rooms, onClose, onSaved, onDraftChange }: {
  date: string
  startTime?: string
  rooms: CalendarRoom[]
  onDraftChange?: (draft: ScheduleDraft | null) => void
  onClose: () => void
  onSaved: (message: string, startAt?: string) => void
}) {
  const { user } = useAuth()
  const [repeat, setRepeat] = useState(false)
  const [courses, setCourses] = useState<CalendarCourse[] | null>(null)
  const [instructors, setInstructors] = useState<CalendarInstructor[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getCalendarCourses(), getCalendarInstructors()])
      .then(([loadedCourses, loadedInstructors]) => { if (active) { setCourses(loadedCourses); setInstructors(loadedInstructors) } })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function save(action: () => Promise<unknown>, message: string, startAt?: string) {
    setSaving(true)
    setError(null)
    try {
      await action()
      onSaved(message, startAt)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  const target: ScheduleFormTarget = repeat ? { kind: 'rule-create', date, startTime } : { kind: 'event-create', date, startTime }

  return (
    <aside className="sticky top-4 grid max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto rounded-panel border border-line bg-paper p-4 shadow-xl" aria-label="Programar clase">
      <button className="absolute top-3 right-3 grid size-9 place-items-center rounded-full text-muted hover:bg-ink/5" type="button" onClick={onClose} aria-label="Cerrar">
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {courses === null && !error ? <p className="m-0 text-sm text-muted">Cargando…</p> : (
        <ScheduleForm
          key={target.kind}
          target={target}
          courses={courses ?? []}
          instructors={instructors}
          rooms={rooms}
          saving={saving}
          error={error}
          compact
          canEditParticipation={canManageSchoolData(user?.role)}
          onToggleRepeat={setRepeat}
          onDraftChange={onDraftChange}
          onCancel={onClose}
          onSubmitEvent={(_id, payload: EventPayload) => void save(() => createCalendarEvent(payload), 'Clase programada.', payload.startAt)}
          onSubmitRule={(_id, payload: RecurringPayload) => void save(() => createRecurringRules(payload), 'Horario semanal creado: sus clases ya están en el calendario.')}
        />
      )}
    </aside>
  )
}
