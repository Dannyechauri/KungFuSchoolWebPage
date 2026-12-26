import { MarkdownField } from '../../components/Markdown'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { SelectField } from '../../components/SelectField'
import type { CalendarCourse, CalendarEvent, CalendarInstructor, CalendarRoom, RecurringPayload, RecurringRule, EventPayload } from './calendarApi'
import { entityKey } from './calendarApi'

/** Lo que se está programando, para dibujarlo en el calendario mientras se rellena (ticket B2). */
export type ScheduleDraft = { date?: string; weekdays?: number[]; startTime: string; endTime: string; title: string }

export type ScheduleFormTarget =
  | { kind: 'event-create'; date: string; startTime?: string }
  | { kind: 'rule-create'; date: string; startTime?: string }
  | { kind: 'event-edit'; event: CalendarEvent }
  | { kind: 'rule-edit'; rule: RecurringRule }

type ScheduleFormProps = {
  target: ScheduleFormTarget
  courses: CalendarCourse[]
  instructors: CalendarInstructor[]
  rooms: CalendarRoom[]
  saving: boolean
  error: string | null
  /** Solo el administrador decide el aforo y si los alumnos ven cuántos asisten. */
  canEditParticipation?: boolean
  onCancel: () => void
  onCancelEvent?: (event: CalendarEvent) => void
  onSubmitEvent: (id: CalendarEvent['id_curso_agendado'] | null, payload: EventPayload) => void
  onSubmitRule: (id: RecurringRule['id_horario_recurrente'] | null, payload: RecurringPayload) => void
  /** En un panel estrecho (al lado del calendario en el ordenador): una sola columna. */
  compact?: boolean
  /** Al crear: interruptor «Se repite cada semana» (cambia entre clase suelta y horario). */
  onToggleRepeat?: (repeat: boolean) => void
  /** Avisa de cada cambio de día, horas o curso (para la vista previa en el calendario). */
  onDraftChange?: (draft: ScheduleDraft | null) => void
}

const weekdays = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 7, label: 'Domingo' },
]

const inputClass = 'min-h-11 w-full rounded-soft border border-line bg-white px-3 text-ink'
const labelClass = 'grid gap-2 text-sm font-bold text-muted'

function parseId(value: FormDataEntryValue | null) {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : 0
}

function defaultEndTime(startTime: string | undefined) {
  if (!startTime) return '20:00'
  const [hours, minutes] = startTime.split(':').map(Number)
  const totalMinutes = Math.min(23 * 60 + 59, hours! * 60 + minutes! + 90)
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`
}

export function ScheduleForm({ target, courses, instructors, rooms, saving, error, canEditParticipation = false, onCancel, onCancelEvent, onSubmitEvent, onSubmitRule, compact = false, onToggleRepeat, onDraftChange }: ScheduleFormProps) {
  const isRule = target.kind === 'rule-create' || target.kind === 'rule-edit'
  const isEditing = target.kind === 'event-edit' || target.kind === 'rule-edit'
  const [validationError, setValidationError] = useState<string | null>(null)
  // Al crear un horario desde un día del calendario, ese día ya viene marcado.
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>(target.kind === 'rule-edit' ? [target.rule.dia_semana]
    : target.kind === 'rule-create' && target.date ? [((new Date(`${target.date}T12:00:00`).getDay() + 6) % 7) + 1] : [])
  const createStartTime = target.kind === 'event-create' || target.kind === 'rule-create' ? target.startTime : undefined
  const currentEvent = target.kind === 'event-edit' ? target.event : null
  const currentEventSpansDates = Boolean(currentEvent && currentEvent.fecha_hora.slice(0, 10) !== currentEvent.fecha_hora_fin.slice(0, 10))
  const currentRule = target.kind === 'rule-edit' ? target.rule : null
  const currentLimit = currentEvent?.limite_participantes ?? currentRule?.limite_participantes ?? null
  const [unlimited, setUnlimited] = useState(currentLimit === null)
  const initialDate = 'date' in target ? target.date : ''
  const currentRoomId = currentEvent?.id_sala ?? currentRule?.id_sala
  const currentInstructorId = currentEvent?.id_instructor ?? currentRule?.id_instructor
  const availableRooms = rooms.filter((room) => room.activo || (currentRoomId !== null && currentRoomId !== undefined && entityKey(room.id_sala) === entityKey(currentRoomId)))
  const availableCourses = courses.filter((course) => !isRule || course.tipo_curso === 'HABITUAL')
  // Si quien la tenía está de baja o desactivado, no se le ofrece: hay que elegir a otro a propósito.
  const withoutInstructor = Boolean(currentEvent?.sin_instructor || currentRule?.sin_instructor)
  const availableInstructors = instructors.filter((instructor) =>
    instructor.activo !== false ||
    (!withoutInstructor && currentInstructorId !== null && currentInstructorId !== undefined && entityKey(instructor.id_instructor) === entityKey(currentInstructorId)),
  )
  // Sin instructor válido (de baja, o que no está en la lista), el desplegable empieza vacío en lugar de
  // elegir el primero sin avisar.
  const currentInstructorListed = currentInstructorId !== null && currentInstructorId !== undefined
    && availableInstructors.some((instructor) => entityKey(instructor.id_instructor) === entityKey(currentInstructorId))
  const mustChooseInstructor = (currentEvent || currentRule) ? (withoutInstructor || !currentInstructorListed) : false

  const formRef = useRef<HTMLFormElement>(null)
  function reportDraft() {
    if (!onDraftChange || !formRef.current) return
    const data = new FormData(formRef.current)
    const course = courses.find((item) => entityKey(item.id_curso) === String(data.get('courseId')))
    const startTime = String(data.get('startTime') ?? '')
    const endTime = String(data.get('endTime') ?? '')
    if (!startTime || !endTime || endTime <= startTime) { onDraftChange(null); return }
    onDraftChange(isRule
      ? { weekdays: selectedWeekdays, startTime, endTime, title: course?.nombre ?? 'Nueva clase' }
      : { date: String(data.get('sessionDate') ?? ''), startTime, endTime, title: course?.nombre ?? 'Nueva clase' })
  }
  // Al abrir, al marcar días y al cambiar de clase suelta a horario, se vuelve a dibujar.
  useEffect(reportDraft, [selectedWeekdays, isRule]) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleWeekday(weekday: number) {
    setSelectedWeekdays((selected) => selected.includes(weekday)
      ? selected.filter((day) => day !== weekday)
      : [...selected, weekday].sort((first, second) => first - second))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError(null)
    const data = new FormData(event.currentTarget)
    const courseId = parseId(data.get('courseId'))
    const instructorId = parseId(data.get('instructorId'))
    const roomId = parseId(data.get('roomId'))

    // Una clase que se quedó sin instructor puede seguir así mientras se cambia otra cosa.
    if (!courseId || (!instructorId && !withoutInstructor) || !roomId) {
      setValidationError('Selecciona un curso, un instructor y una sala activa.')
      return
    }

    let settings: { participantLimit?: number | null; showAttendeeCount?: boolean } = {}
    if (canEditParticipation) {
      const limit = Number(data.get('participantLimit'))
      if (!unlimited && (!Number.isInteger(limit) || limit < 1)) {
        setValidationError('El límite de participantes debe ser un número entero mayor que cero.')
        return
      }
      settings = { participantLimit: unlimited ? null : limit, showAttendeeCount: data.get('showAttendeeCount') === 'on' }
    }

    if (isRule) {
      const payload: RecurringPayload = {
        courseId,
        ...(instructorId ? { instructorId } : {}),
        roomId,
        weekdays: target.kind === 'rule-edit' ? [target.rule.dia_semana] : selectedWeekdays,
        startTime: String(data.get('startTime')),
        endTime: String(data.get('endTime')),
        startsOn: String(data.get('startsOn')),
        endsOn: String(data.get('endsOn') || '') || null,
        ...settings,
      }
      if (!payload.weekdays.length) {
        setValidationError('Selecciona al menos un día de la semana.')
        return
      }
      if (payload.endTime <= payload.startTime) {
        setValidationError('La hora de fin debe ser posterior a la de inicio.')
        return
      }
      if (payload.endsOn && payload.endsOn < payload.startsOn) {
        setValidationError('La fecha final debe ser posterior a la inicial.')
        return
      }
      onSubmitRule(currentRule?.id_horario_recurrente ?? null, payload)
      return
    }

    const sessionDate = String(data.get('sessionDate'))
    const startAt = `${sessionDate}T${String(data.get('startTime'))}:00`
    const endAt = `${sessionDate}T${String(data.get('endTime'))}:00`
    if (endAt <= startAt) {
      setValidationError('El final debe ser posterior al inicio.')
      return
    }
    const description = String(data.get('description') ?? '').trim() || null
    onSubmitEvent(currentEvent?.id_curso_agendado ?? null, { courseId, ...(instructorId ? { instructorId } : {}), roomId, startAt, endAt, description, ...settings })
  }

  return (
    <form ref={formRef} className="grid gap-5" onSubmit={submit} onInput={reportDraft} onChange={reportDraft}>
      <div>
        <h2 className="m-0 text-xl font-bold text-ink">
          {target.kind === 'event-edit' ? 'Editar clase' : target.kind === 'rule-edit' ? 'Editar horario habitual' : 'Programar clase'}
        </h2>
        {currentEvent?.id_horario_recurrente ? <p className="mt-1 text-sm text-muted">Este cambio afecta solo a esta clase, no a las demás semanas.</p> : null}
        {currentEventSpansDates ? <p className="mt-1 rounded-soft bg-gold/15 p-3 text-sm text-red-dark" role="status">Esta clase antigua ocupa varios días. Al guardarla quedará solo en el primero; crea otra clase para cada uno de los demás días.</p> : null}
      </div>

      {onToggleRepeat && !isEditing ? (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-soft border border-line bg-white px-3 text-sm font-bold text-ink">
          Se repite cada semana
          <input className="size-5 accent-red" type="checkbox" role="switch" checked={isRule} onChange={(event) => onToggleRepeat(event.target.checked)} />
        </label>
      ) : null}

      <div className={compact ? 'grid gap-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'}>
        <label className={labelClass}>
          Curso
          <SelectField name="courseId" defaultValue={entityKey(currentEvent?.id_curso ?? currentRule?.id_curso ?? availableCourses[0]?.id_curso ?? '')} required>
            {availableCourses.map((course) => <option key={entityKey(course.id_curso)} value={entityKey(course.id_curso)}>{course.nombre} · {course.tipo_curso === 'HABITUAL' ? 'Habitual' : 'Especial'}</option>)}
          </SelectField>
        </label>
        <label className={labelClass}>
          Instructor
          <SelectField name="instructorId" defaultValue={mustChooseInstructor ? '' : entityKey(currentEvent?.id_instructor ?? currentRule?.id_instructor ?? availableInstructors[0]?.id_instructor ?? '')} required={!withoutInstructor}>
            {mustChooseInstructor ? <option value="" disabled={!withoutInstructor}>{withoutInstructor ? 'Sin instructor por ahora' : 'Elige otro instructor'}</option> : null}
            {availableInstructors.map((instructor) => <option key={entityKey(instructor.id_instructor)} value={entityKey(instructor.id_instructor)}>{instructor.nombre}{instructor.activo === false ? ' · Inactivo' : ''}</option>)}
          </SelectField>
        </label>
        <label className={labelClass}>
          Sala
          <SelectField name="roomId" defaultValue={entityKey(currentRoomId ?? availableRooms.find((room) => room.activo)?.id_sala ?? '')} required>
            {availableRooms.map((room) => <option key={entityKey(room.id_sala)} value={entityKey(room.id_sala)}>{room.nombre}{room.activo ? '' : ' · Inactiva'}</option>)}
          </SelectField>
        </label>

        {isRule ? (
          <>
            <fieldset className={`grid gap-2 border-0 p-0 ${compact ? '' : 'sm:col-span-2 xl:col-span-3'}`}>
              <legend className="mb-2 text-sm font-bold text-muted">Días de la semana</legend>
              <div className="flex flex-wrap gap-2">
                {weekdays.map((day) => {
                  const checked = selectedWeekdays.includes(day.value)
                  return (
                    <label key={day.value} className={`cursor-pointer rounded-full border px-3 py-2 text-sm font-bold ${checked ? 'border-red bg-red text-white' : 'border-line bg-white text-muted'}`}>
                      <input className="sr-only" type="checkbox" checked={checked} disabled={target.kind === 'rule-edit'} onChange={() => toggleWeekday(day.value)} />
                      {day.label}
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <label className={labelClass}>
              Hora de inicio
              <input className={inputClass} name="startTime" type="time" defaultValue={currentRule?.hora_inicio.slice(0, 5) ?? createStartTime ?? '18:30'} required />
            </label>
            <label className={labelClass}>
              Hora de fin
              <input className={inputClass} name="endTime" type="time" defaultValue={currentRule?.hora_fin.slice(0, 5) ?? defaultEndTime(createStartTime)} required />
            </label>
            <label className={labelClass}>
              Desde
              <input className={inputClass} name="startsOn" type="date" defaultValue={currentRule?.fecha_inicio ?? initialDate} required />
            </label>
            <label className={labelClass}>
              Hasta (opcional)
              <input className={inputClass} name="endsOn" type="date" defaultValue={currentRule?.fecha_fin ?? ''} />
            </label>
          </>
        ) : (
          <>
            <label className={labelClass}>
              Día
              <input className={inputClass} name="sessionDate" type="date" defaultValue={currentEvent?.fecha_hora.slice(0, 10) ?? initialDate} required />
            </label>
            <label className={labelClass}>
              Hora de inicio
              <input className={inputClass} name="startTime" type="time" defaultValue={currentEvent?.fecha_hora.slice(11, 16) ?? (target.kind === 'event-create' ? target.startTime : undefined) ?? '18:30'} required />
            </label>
            <label className={labelClass}>
              Hora de fin
              <input className={inputClass} name="endTime" type="time" defaultValue={currentEvent?.fecha_hora_fin.slice(11, 16) ?? defaultEndTime(target.kind === 'event-create' ? target.startTime : undefined)} required />
            </label>
          </>
        )}
      </div>

      {/* Lo que casi nunca se toca (descripción, plazas), plegado (ticket B2). */}
      {!isRule || canEditParticipation ? <details className="group rounded-soft border border-line bg-white/60 px-3" open={Boolean(currentEvent?.descripcion) || (currentLimit !== null && currentLimit !== undefined)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-red-dark">
          Más opciones
          <span className="text-lg leading-none text-muted transition-transform group-open:rotate-90" aria-hidden="true">›</span>
        </summary>
        <div className="grid gap-4 pb-3">
          {!isRule ? (
              <label className={labelClass}>
                Descripción
                <MarkdownField label="Descripción" className={`${inputClass} min-h-24 py-3`} name="description" defaultValue={currentEvent?.descripcion ?? ''} maxLength={2000} />
              </label>
          ) : null}
        {canEditParticipation ? (
          <fieldset className={`grid gap-4 rounded-soft border border-line p-4 ${compact ? '' : 'sm:grid-cols-2'}`}>
            <legend className="px-1 text-sm font-bold text-muted">Participantes</legend>
            <label className={labelClass}>
              Límite de plazas de alumno
              <input className={`${inputClass} disabled:opacity-60`} name="participantLimit" type="number" min={1} step={1} defaultValue={currentLimit ?? ''} disabled={unlimited} required={!unlimited} />
            </label>
            <div className="grid content-end gap-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                <input type="checkbox" checked={unlimited} onChange={(event) => setUnlimited(event.target.checked)} />
                Sin límite de participantes
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                <input name="showAttendeeCount" type="checkbox" defaultChecked={currentEvent?.mostrar_asistentes ?? currentRule?.mostrar_asistentes ?? false} />
                Mostrar a los alumnos cuántos asisten
              </label>
            </div>
            {isRule ? <p className="m-0 text-xs text-muted sm:col-span-2">Se aplica a todas las clases que vienen de este horario.</p> : null}
          </fieldset>
        ) : null}
        </div>
      </details> : null}

      {!availableCourses.length ? <p className="m-0 text-sm font-semibold text-red-dark">Crea primero un curso {isRule ? 'habitual' : ''} para poder programarlo.</p> : null}
      {!availableInstructors.length ? <p className="m-0 text-sm font-semibold text-red-dark">No hay instructores disponibles.</p> : null}
      {!availableRooms.some((room) => room.activo || entityKey(room.id_sala) === entityKey(currentRoomId ?? '')) ? <p className="m-0 text-sm font-semibold text-red-dark">Añade una sala activa antes de programar actividades.</p> : null}
      {validationError || error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{validationError ?? error}</p> : null}

      <div className="flex flex-wrap gap-3">
        <button className="min-h-11 rounded-full bg-red px-5 text-sm font-bold text-white hover:bg-red-dark disabled:opacity-50" type="submit" disabled={saving || !availableCourses.length || !availableInstructors.length || !availableRooms.length}>
          {saving ? 'Guardando…' : isEditing ? 'Guardar cambios' : isRule ? 'Programar horario' : 'Programar clase'}
        </button>
        {target.kind === 'event-edit' && target.event.activo && onCancelEvent ? <button className="min-h-11 rounded-full border border-red px-5 text-sm font-bold text-red-dark disabled:opacity-50" type="button" onClick={() => onCancelEvent(target.event)} disabled={saving}>Cancelar clase</button> : null}
        <button className="min-h-11 rounded-full border border-line px-5 text-sm font-bold text-muted" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>
      </div>
    </form>
  )
}
