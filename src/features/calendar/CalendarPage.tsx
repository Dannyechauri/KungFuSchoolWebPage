import { useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { PanelCard } from '../../components/PanelCard'
import { SelectField } from '../../components/SelectField'
import { useAuth } from '../auth/useAuth'
import { canManageCalendar, canManageSchoolData, hasOwnProfile } from '../auth/permissions'
import {
  entityKey,
  acknowledgeCancellationNotification,
  acknowledgeEventResponse,
  deleteCalendarEvent,
  getCalendarEvents,
  getEventNotifications,
  getPendingCancellationNotifications,
  getCalendarRooms,
  respondToEventRequest,
  joinCalendarEvent,
  restoreCalendarEvent,
  type CalendarEvent,
  type CalendarRoom,
  type CancellationNotification,
  type EventNotifications,
  type EventRequest,
  type EventResponseNotice,
} from './calendarApi'
import { calendarErrorMessage } from './calendarErrors'
import { EventEditor, type EventEditScope } from './EventEditor'
import { EventParticipation } from './EventParticipation'
import {
  addDays,
  addDaysToKey,
  addMonths,
  chineseZodiac,
  dateFromKey,
  dateKey,
  formatCalendarDate,
  formatTime,
  madridNowParts,
  minutesOfDateTime,
  monthDateKeys,
  startOfMonth,
  startOfWeek,
  weekDateKeys,
} from './calendarDate'
import type { CalendarNavigationState, CalendarPageState, CalendarView } from './calendarNavigation'
import { dayEvents, eventColor, eventRoom, eventTimeRange, eventTimeRangeForDay, isCurrentInstructor } from './calendarDisplay'
import { MobileAgenda, MobileMonth } from './MobileCalendar'

type PositionedEvent = { event: CalendarEvent; start: number; end: number; lane: number; laneCount: number }

const weekdays = [
  { value: 1, label: 'Lun' },
  { value: 2, label: 'Mar' },
  { value: 3, label: 'Mié' },
  { value: 4, label: 'Jue' },
  { value: 5, label: 'Vie' },
  { value: 6, label: 'Sáb' },
  { value: 7, label: 'Dom' },
]

const buttonClass = 'min-h-10 rounded-full px-4 text-sm font-bold'
function layoutDayEvents(events: CalendarEvent[], day: string): PositionedEvent[] {
  const positioned = dayEvents(events, day)
    .filter((event) => event.fecha_hora.slice(0, 10) === event.fecha_hora_fin.slice(0, 10))
    .map((event) => ({ event, start: minutesOfDateTime(event.fecha_hora), end: minutesOfDateTime(event.fecha_hora_fin), lane: 0, laneCount: 1 }))
    .sort((first, second) => first.start - second.start || first.end - second.end)

  const clusters: PositionedEvent[][] = []
  let clusterEnd = -1
  for (const event of positioned) {
    if (!clusters.length || event.start >= clusterEnd) {
      clusters.push([event])
      clusterEnd = event.end
    } else {
      clusters[clusters.length - 1]?.push(event)
      clusterEnd = Math.max(clusterEnd, event.end)
    }
  }

  for (const cluster of clusters) {
    const laneEnds: number[] = []
    for (const event of cluster) {
      let lane = laneEnds.findIndex((end) => end <= event.start)
      if (lane < 0) lane = laneEnds.length
      laneEnds[lane] = event.end
      event.lane = lane
    }
    for (const event of cluster) event.laneCount = laneEnds.length
  }
  return positioned
}

function tooltipPosition(button: HTMLButtonElement) {
  const rect = button.getBoundingClientRect()
  const width = 280
  const height = 150
  const left = rect.right + width + 12 < window.innerWidth ? rect.right + 8 : Math.max(8, rect.left - width - 8)
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - height - 8))
  return { left, top }
}

function EventCardButton({ event, onSelect, compact = false, className = '', children, ...buttonProps }: Omit<ComponentPropsWithoutRef<'button'>, 'onClick' | 'onDoubleClick' | 'onKeyDown'> & {
  event: CalendarEvent
  onSelect: () => void
  compact?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const collapseTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!expanded) return
    function handleOutsideClick(clickEvent: MouseEvent) {
      if (clickEvent.target instanceof Node && !buttonRef.current?.contains(clickEvent.target)) setExpanded(false)
    }
    document.addEventListener('click', handleOutsideClick, true)
    return () => {
      document.removeEventListener('click', handleOutsideClick, true)
      if (collapseTimer.current !== null) {
        window.clearTimeout(collapseTimer.current)
        collapseTimer.current = null
      }
    }
  }, [expanded])

  return (
    <button
      {...buttonProps}
      ref={buttonRef}
      className={`${className} min-w-0 touch-manipulation break-words aria-expanded:relative aria-expanded:z-10 aria-expanded:block aria-expanded:w-full aria-expanded:whitespace-normal aria-expanded:rounded-soft aria-expanded:bg-paper aria-expanded:p-3 aria-expanded:shadow-xl ${compact ? 'aria-expanded:h-auto aria-expanded:min-h-full aria-expanded:overflow-visible' : ''}`}
      type="button"
      aria-expanded={expanded}
      title="Un clic: descripción. Doble clic o Enter: abrir actividad."
      onClick={(clickEvent) => {
        if (clickEvent.detail > 1) return
        if (expanded && clickEvent.detail !== 0) {
          // Keep the second click on the expanded card until double-click detection finishes.
          if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current)
          collapseTimer.current = window.setTimeout(() => setExpanded(false), 500)
        } else {
          setExpanded((current) => !current)
        }
      }}
      onDoubleClick={() => { setExpanded(false); onSelect() }}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape' && expanded) {
          keyEvent.stopPropagation()
          setExpanded(false)
        }
        if (keyEvent.key === 'Enter') {
          keyEvent.preventDefault()
          setExpanded(false)
          onSelect()
        }
      }}
    >
      {children}
      {expanded ? (
        <span className="mt-2 grid gap-2 whitespace-pre-wrap break-words text-xs font-normal leading-5 text-ink">
          {event.descripcion ? <span>{event.descripcion}</span> : null}
          {event.curso_descripcion ? <span>{event.curso_descripcion}</span> : null}
          {!event.descripcion && !event.curso_descripcion ? <span>Sin descripción.</span> : null}
        </span>
      ) : null}
    </button>
  )
}

function CalendarEventCard({ event, instructorId, onSelect, compact = false, showTooltip = false }: { event: CalendarEvent; instructorId?: number | null; onSelect: () => void; compact?: boolean; showTooltip?: boolean }) {
  const [tooltip, setTooltip] = useState<{ left: number; top: number } | null>(null)
  const color = eventColor(event)
  const assignedToCurrentInstructor = isCurrentInstructor(event, instructorId)
  const duration = minutesOfDateTime(event.fecha_hora_fin) - minutesOfDateTime(event.fecha_hora)
  const compactLabel = compact && duration < 55
  const updateTooltip = (button: HTMLButtonElement) => {
    const position = tooltipPosition(button)
    setTooltip((current) => current?.left === position.left && current.top === position.top ? current : position)
  }
  const openEvent = () => {
    setTooltip(null)
    onSelect()
  }

  return (
    <>
      <EventCardButton
        event={event}
        compact={compact}
        className={`w-full rounded-soft border text-left ${compact ? 'h-full min-h-0 overflow-hidden' : ''} ${compactLabel ? duration < 22 ? 'px-1 py-0' : 'p-1.5' : compact ? 'p-2' : 'p-3'} ${color.border} ${color.surface} ${color.text} ${assignedToCurrentInstructor ? 'ring-2 ring-ink ring-offset-1' : ''} ${event.activo ? 'hover:brightness-95' : 'opacity-70'}`}
        onSelect={openEvent}
        onMouseEnter={(mouseEvent) => { if (showTooltip) updateTooltip(mouseEvent.currentTarget) }}
        onMouseMove={(mouseEvent) => { if (showTooltip && tooltip) updateTooltip(mouseEvent.currentTarget) }}
        onMouseLeave={() => setTooltip(null)}
        onFocus={(focusEvent) => { if (showTooltip) updateTooltip(focusEvent.currentTarget) }}
        onBlur={() => setTooltip(null)}
        aria-label={`${event.curso_nombre}, ${eventTimeRange(event)}, ${eventRoom(event)}`}
        aria-describedby={tooltip && showTooltip ? `event-tooltip-${entityKey(event.id_curso_agendado)}` : undefined}
      >
        {compactLabel ? (
          <span className={`block truncate font-black ${duration < 22 ? 'text-[0.6rem] leading-3' : 'text-[0.68rem] leading-4'} ${!event.activo ? 'line-through' : ''}`}>
            {eventTimeRange(event)} · {event.curso_nombre}
          </span>
        ) : (
          <>
            <span className={`block truncate text-xs font-black ${!event.activo ? 'line-through' : ''}`}>{eventTimeRange(event)}</span>
            <strong className={`mt-1 block leading-5 ${compact ? 'truncate text-xs' : 'text-sm'} ${!event.activo ? 'line-through' : ''}`}>{event.curso_nombre}</strong>
          </>
        )}
        {!compact ? <span className="mt-1 block text-xs opacity-80">{eventRoom(event)} · {event.instructor_nombre}</span> : null}
        {!compact && event.activo && (event.mi_participacion || event.asistentes || event.completo) ? (
          <span className="mt-1 block truncate text-[0.68rem] font-bold">
            {[
              event.mi_participacion ? '✓ Apuntado' : null,
              event.asistentes ? `${event.asistentes.alumnos}${event.limite_participantes === null ? '' : `/${event.limite_participantes}`} asistentes` : null,
              event.completo ? 'Completo' : null,
            ].filter(Boolean).join(' · ')}
          </span>
        ) : null}
        {!event.activo ? <span className="mt-1 block text-[0.68rem] font-bold uppercase tracking-wide">Cancelada</span> : null}
        {event.activo && event.estado_instructor === 'PENDIENTE' ? <span className="mt-1 block text-[0.68rem] font-bold uppercase tracking-wide">Pendiente del instructor</span> : null}
      </EventCardButton>
      {tooltip && showTooltip ? createPortal(
        <div
          id={`event-tooltip-${entityKey(event.id_curso_agendado)}`}
          className={`pointer-events-none fixed z-50 w-70 rounded-panel border p-3 text-sm shadow-xl ${color.border} ${color.surface} ${color.text}`}
          style={tooltip}
          role="tooltip"
        >
          <strong className="block">{event.curso_nombre}</strong>
          <span className="mt-1 block">{eventTimeRange(event)} · {eventRoom(event)}</span>
          <span className="mt-1 block">{event.instructor_nombre}</span>
          <span className="mt-1 block text-xs opacity-80">{event.curso_tema} · {event.tipo_curso === 'HABITUAL' ? 'Habitual' : 'Especial'}</span>
        </div>,
        document.body,
      ) : null}
    </>
  )
}

function WeekSchedule({ events, weekKeys, instructorId, onSelectDay, onSelectEvent, onCreateEvent, mobile }: {
  events: CalendarEvent[]
  weekKeys: string[]
  instructorId?: number | null
  onSelectDay: (day: string) => void
  onSelectEvent: (event: CalendarEvent) => void
  onCreateEvent?: (day: string, time: string) => void
  mobile: boolean
}) {
  const singleDayEvents = events.filter((event) => event.fecha_hora.slice(0, 10) === event.fecha_hora_fin.slice(0, 10))
  const allTimes = singleDayEvents.flatMap((event) => [minutesOfDateTime(event.fecha_hora), minutesOfDateTime(event.fecha_hora_fin)])
  const firstHour = Math.min(8, ...allTimes.map((minutes) => Math.floor(minutes / 60)))
  const lastHour = Math.max(21, ...allTimes.map((minutes) => Math.ceil(minutes / 60)))
  const startMinute = Math.max(0, firstHour * 60)
  const endMinute = Math.min(24 * 60, lastHour * 60)
  const pixelsPerMinute = 1.2
  const timelineHeight = Math.max((endMinute - startMinute) * pixelsPerMinute, 13 * 60 * pixelsPerMinute)
  const hours = Array.from({ length: Math.max(1, Math.ceil(endMinute / 60) - Math.floor(startMinute / 60) + 1) }, (_, index) => Math.floor(startMinute / 60) + index)
  const spanningEvents = events.filter((event) => event.fecha_hora.slice(0, 10) !== event.fecha_hora_fin.slice(0, 10))

  if (mobile) {
    return (
      <div className="grid gap-4" aria-label="Agenda semanal">
        {weekKeys.map((day) => {
          const activities = dayEvents(events, day).sort((first, second) => first.fecha_hora.localeCompare(second.fecha_hora))
          return (
            <section key={day} className={`min-w-0 rounded-soft border p-3 ${day === madridNowParts().date ? 'border-gold bg-gold/5' : 'border-line bg-white/60'}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <button className="min-h-11 text-left text-sm font-bold capitalize text-ink" type="button" onClick={() => onSelectDay(day)}>
                  {formatCalendarDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}
                </button>
                {onCreateEvent ? <button className="min-h-11 min-w-11 rounded-full border border-line text-lg font-bold text-red-dark" type="button" aria-label={`Crear actividad el ${formatCalendarDate(day, { day: 'numeric', month: 'long' })}`} onClick={() => onCreateEvent(day, '18:30')}>+</button> : null}
              </div>
              {activities.length ? (
                <div className="grid gap-3">
                  {activities.map((event) => (
                    <div key={entityKey(event.id_curso_agendado)} className="min-w-0">
                      <CalendarEventCard event={event} instructorId={instructorId} onSelect={() => onSelectEvent(event)} />
                      <button className="min-h-11 w-full text-right text-sm font-bold text-red-dark" type="button" aria-label={`Abrir actividad: ${event.curso_nombre}`} onClick={() => onSelectEvent(event)}>Abrir actividad →</button>
                    </div>
                  ))}
                </div>
              ) : <p className="m-0 text-sm text-muted">Sin actividades</p>}
            </section>
          )
        })}
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <div className="overflow-auto rounded-soft border border-line bg-white/70">
        <div className="min-w-[76rem]">
          <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-line bg-paper/70">
            <div />
            {weekKeys.map((day, index) => (
              <div key={day} className="border-l border-line">
                <button className="w-full px-2 py-3 text-center hover:bg-gold/10" type="button" onClick={() => onSelectDay(day)}>
                  <span className="block text-xs font-black uppercase tracking-wide text-red-dark">{weekdays[index]?.label}</span>
                  <strong className="mt-1 block text-lg text-ink">{formatCalendarDate(day, { day: 'numeric', month: 'short' })}</strong>
                </button>
                {spanningEvents.filter((event) => event.fecha_hora.slice(0, 10) === day).map((event) => (
                  <div key={entityKey(event.id_curso_agendado)} className="px-1 pb-2">
                    <CalendarEventCard event={event} instructorId={instructorId} onSelect={() => onSelectEvent(event)} compact />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
            <div className="relative text-right text-xs font-semibold text-muted" style={{ height: timelineHeight }}>
              {hours.map((hour) => (
                <span key={hour} className="absolute right-2 -translate-y-1/2" style={{ top: (hour * 60 - startMinute) * pixelsPerMinute }}>{String(hour).padStart(2, '0')}:00</span>
              ))}
            </div>
            {weekKeys.map((day) => {
              const laidOut = layoutDayEvents(events, day)
              const today = day === madridNowParts().date
              return (
                <div
                  key={day}
                  className={`relative border-l border-line ${today ? 'bg-gold/5' : ''}`}
                  style={{
                    height: timelineHeight,
                    backgroundImage: 'linear-gradient(to bottom, rgb(225 210 196 / 36%) 1px, transparent 1px)',
                    backgroundSize: `100% ${5 * pixelsPerMinute}px`,
                  }}
                >
                  {hours.map((hour) => (
                    <div key={hour} className="absolute inset-x-0 border-t border-line/70" style={{ top: (hour * 60 - startMinute) * pixelsPerMinute }} />
                  ))}
                      {onCreateEvent ? Array.from({ length: Math.ceil((endMinute - startMinute) / 30) }, (_, index) => {
                        const minute = startMinute + index * 30
                        const hour = Math.floor(minute / 60)
                        const minutePart = minute % 60
                        const time = `${String(hour).padStart(2, '0')}:${String(minutePart).padStart(2, '0')}`
                        const slotHeight = Math.min(30, endMinute - minute) * pixelsPerMinute
                        return (
                          <button
                            key={time}
                            className="group absolute inset-x-0 z-[1] cursor-crosshair text-left hover:bg-red/5 focus-visible:z-[5]"
                            style={{ top: (minute - startMinute) * pixelsPerMinute, height: slotHeight }}
                            type="button"
                            aria-label={`Crear actividad el ${formatCalendarDate(day, { day: 'numeric', month: 'long' })} a las ${time}`}
                            onClick={() => onCreateEvent(day, time)}
                          >
                            <span className="sr-only">Crear actividad a las {time}</span>
                            <span className="pointer-events-none absolute right-2 top-1 hidden text-sm font-bold text-red-dark group-hover:block" aria-hidden="true">+</span>
                          </button>
                        )
                      }) : null}
                  {laidOut.map(({ event, start, end, lane, laneCount }) => {
                    const style: CSSProperties = {
                      top: (start - startMinute) * pixelsPerMinute,
                      height: (end - start) * pixelsPerMinute,
                      left: `calc(${lane * 100 / laneCount}% + 3px)`,
                      width: `calc(${100 / laneCount}% - 6px)`,
                    }
                    return (
                      <div key={entityKey(event.id_curso_agendado)} className="absolute z-[2] has-[[aria-expanded=true]]:z-20" style={style}>
                        <CalendarEventCard event={event} instructorId={instructorId} onSelect={() => onSelectEvent(event)} compact showTooltip={laneCount > 1 || end - start < 55} />
                      </div>
                    )
                  })}
                  {!dayEvents(events, day).length ? <span className="absolute left-2 top-3 text-xs text-muted">Sin actividades</span> : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * «Calendario» (Semana y Mes) y «Actividades» (la lista de próximas clases, con «Mis clases» y «Todas»)
 * son la misma página en dos modos (ticket C3).
 */
export function CalendarPage({ mode = 'calendar' }: { mode?: 'calendar' | 'activities' }) {
  const activities = mode === 'activities'
  const { user } = useAuth()
  const [mobile, setMobile] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const updateViewport = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])
  const noticeCallbacks = useOutletContext<{
    onPendingCancellationNoticesChange?: (count: number) => void
    onPendingEventNoticesChange?: (count: number) => void
  } | undefined>()
  const onPendingCancellationNoticesChange = noticeCallbacks?.onPendingCancellationNoticesChange
  const onPendingEventNoticesChange = noticeCallbacks?.onPendingEventNoticesChange
  const canManage = canManageCalendar(user?.role)
  const canParticipate = hasOwnProfile(user?.role)
  const canEditParticipation = canManageSchoolData(user?.role)
  const navigate = useNavigate()
  const location = useLocation()
  const navigationState = location.state as CalendarNavigationState | null
  const restoredCalendarState = navigationState?.calendarState
  const initialToday = madridNowParts().date
  // Actividades es siempre la lista; el calendario, Semana (por defecto) o Mes.
  const restoredView = restoredCalendarState?.view
  const [view, setView] = useState<CalendarView>(activities ? 'upcoming' : restoredView && restoredView !== 'upcoming' ? restoredView : 'week')
  // En Actividades, de serie solo lo tuyo: a lo que vas o lo que das.
  const [mineOnly, setMineOnly] = useState(true)
  const [upcomingDays, setUpcomingDays] = useState(30)
  // Filtros de Actividades (ticket B2): buscador, instructor y tipo; las fechas usan upcomingDays.
  const [search, setSearch] = useState('')
  const [instructorFilter, setInstructorFilter] = useState('')
  const [kindFilter, setKindFilter] = useState<'' | 'HABITUAL' | 'CURSO_ESPECIAL'>('')
  const [monthDay, setMonthDay] = useState(initialToday)
  const [joiningKey, setJoiningKey] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [monthDate, setMonthDate] = useState(() => startOfMonth(dateFromKey(restoredCalendarState?.monthDate ?? initialToday)))
  const [weekDate, setWeekDate] = useState(() => startOfWeek(dateFromKey(restoredCalendarState?.weekDate ?? initialToday)))
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(restoredCalendarState?.roomId ?? null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  // La clase abierta recuerda en qué navegación se abrió: si se toca el menú (aunque sea
  // «Calendario» otra vez), el detalle se cierra solo.
  const [selection, setSelection] = useState<{ event: CalendarEvent; at: string } | null>(() => navigationState?.openEvent ? { event: navigationState.openEvent, at: location.key } : null)
  const selectedEvent = selection && selection.at === location.key ? selection.event : null
  function setSelectedEvent(event: CalendarEvent | null) {
    setSelection(event ? { event, at: location.key } : null)
  }
  const [editing, setEditing] = useState<{ eventKey: string; scope: EventEditScope } | null>(null)
  const [eventNotice, setEventNotice] = useState<{ eventKey: string; text: string } | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function closeEvent() {
    // Si se llegó al detalle desde otra pantalla (p. ej. «Hoy»), «Atrás» vuelve allí.
    if (navigationState?.openEvent && selection?.at === location.key) {
      navigate(-1)
      return
    }
    setSelection(null)
    setEditing(null)
    setEventNotice(null)
    setDeleteError(null)
  }

  async function deleteEvent(event: CalendarEvent) {
    if (!window.confirm(`¿Eliminar definitivamente «${event.curso_nombre}»? También se borrarán sus asistencias, inscripciones y avisos. Esta acción no se puede deshacer.`)) return
    setDeleteError(null)
    try {
      await deleteCalendarEvent(event.id_curso_agendado)
      closeEvent()
      setEventsVersion((version) => version + 1)
    } catch (error: unknown) {
      setDeleteError(calendarErrorMessage(error))
    }
  }

  async function restoreEvent(event: CalendarEvent) {
    setDeleteError(null)
    try {
      await restoreCalendarEvent(event.id_curso_agendado)
      setEventNotice({ eventKey: entityKey(event.id_curso_agendado), text: 'Clase recuperada.' })
      setEventsVersion((version) => version + 1)
    } catch (error: unknown) {
      setDeleteError(calendarErrorMessage(error))
    }
  }

  useEffect(() => {
    if (!selectedDate && !selectedEvent) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (selectedEvent) {
          setSelection(null)
          setEditing(null)
          setEventNotice(null)
          setDeleteError(null)
        } else setSelectedDate(null)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selectedDate, selectedEvent])

  // En el ordenador, con el detalle abierto (ventana sobre la página), la página de detrás no se
  // desplaza. En el móvil no hace falta: el detalle tapa todo el hueco entre cabecera y menú, y
  // bloquear el scroll de <body> hacía que Safari (iPhone) no repintara la cabecera al volver.
  useEffect(() => {
    if (!selectedEvent || mobile) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [selectedEvent, mobile])

  const [rooms, setRooms] = useState<CalendarRoom[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [cancellationNotifications, setCancellationNotifications] = useState<CancellationNotification[]>([])
  const [eventNotifications, setEventNotifications] = useState<EventNotifications>({ requests: [], responses: [] })
  const [notificationOwnerId, setNotificationOwnerId] = useState<number | null>(null)
  const [notificationError, setNotificationError] = useState<string | null>(null)
  const [acknowledgingNoticeId, setAcknowledgingNoticeId] = useState<string | null>(null)
  const [busyEventNoticeId, setBusyEventNoticeId] = useState<string | null>(null)
  const [loadedMetadataKey, setLoadedMetadataKey] = useState<string | null>(null)
  const [loadedEventsKey, setLoadedEventsKey] = useState<string | null>(null)
  const [metadataError, setMetadataError] = useState<string | null>(null)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [metadataVersion, setMetadataVersion] = useState(0)
  const [eventsVersion, setEventsVersion] = useState(0)

  const studentId = user?.studentId
  const signedInUserId = user?.userId

  useEffect(() => {
    if (signedInUserId === undefined) return
    const ownerId = typeof studentId === 'number' ? studentId : null
    let active = true
    async function refreshNotifications() {
      try {
        const [notices, eventNotices] = await Promise.all([
          ownerId === null ? Promise.resolve([] as CancellationNotification[]) : getPendingCancellationNotifications(),
          getEventNotifications(),
        ])
        if (active) {
          setCancellationNotifications(notices)
          setEventNotifications(eventNotices)
          setNotificationOwnerId(ownerId)
          onPendingCancellationNoticesChange?.(notices.length)
          onPendingEventNoticesChange?.(eventNotices.requests.length + eventNotices.responses.length)
          setNotificationError(null)
        }
      } catch (error: unknown) {
        if (active) setNotificationError(calendarErrorMessage(error))
      }
    }
    void refreshNotifications()
    const interval = window.setInterval(() => void refreshNotifications(), 30_000)
    window.addEventListener('focus', refreshNotifications)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshNotifications)
    }
  }, [onPendingCancellationNoticesChange, onPendingEventNoticesChange, studentId, signedInUserId])

  const today = madridNowParts()
  const weekKeys = useMemo(() => weekDateKeys(weekDate), [weekDate])
  const monthKeys = useMemo(() => monthDateKeys(monthDate), [monthDate])
  const range = useMemo(() => {
    if (view === 'week') return { from: `${weekKeys[0]}T00:00`, to: `${addDaysToKey(weekKeys[6] ?? today.date, 1)}T00:00` }
    if (view === 'month') return { from: `${monthKeys[0]}T00:00`, to: `${addDaysToKey(monthKeys[41] ?? today.date, 1)}T00:00` }
    return { from: `${today.date}T00:00`, to: `${addDaysToKey(today.date, activities || mobile ? upcomingDays : 90)}T23:59` }
  }, [view, weekKeys, monthKeys, today.date, mobile, upcomingDays, activities])
  const metadataRequestKey = `rooms:${metadataVersion}`
  const eventsRequestKey = `${range.from}|${range.to}|${selectedRoomId ?? 'all'}|${eventsVersion}`
  const metadataLoading = loadedMetadataKey !== metadataRequestKey
  const eventsLoading = loadedEventsKey !== eventsRequestKey
  const monthTitle = formatCalendarDate(dateKey(monthDate), { month: 'long', year: 'numeric' })
  const weekTitle = `${formatCalendarDate(weekKeys[0] ?? today.date, { day: 'numeric', month: 'short' })} – ${formatCalendarDate(weekKeys[6] ?? today.date, { day: 'numeric', month: 'long', year: 'numeric' })}`
  const activitiesForSelectedDate = useMemo(() => selectedDate ? dayEvents(events, selectedDate) : [], [events, selectedDate])
  const shownEvent = selectedEvent
    ? events.find((event) => entityKey(event.id_curso_agendado) === entityKey(selectedEvent.id_curso_agendado)) ?? selectedEvent
    : null
  const shownEventKey = shownEvent ? entityKey(shownEvent.id_curso_agendado) : ''
  const editScope = shownEvent && editing?.eventKey === shownEventKey ? editing.scope : null
  const shownNotice = shownEvent && eventNotice?.eventKey === shownEventKey ? eventNotice.text : null
  const instructorId = user?.instructorId ?? null
  const showMineToggle = activities && (canParticipate || instructorId !== null)
  const upcomingEvents = useMemo(() => events
    .filter((event) => event.activo && event.fecha_hora_fin >= today.dateTime)
    .filter((event) => !showMineToggle || !mineOnly || Boolean(event.mi_participacion) || (instructorId !== null && Number(event.id_instructor) === Number(instructorId)))
    .sort((first, second) => first.fecha_hora.localeCompare(second.fecha_hora)), [events, today.dateTime, showMineToggle, mineOnly, instructorId])
  // Instructores con alguna clase en las fechas elegidas, para el filtro.
  const instructorOptions = useMemo(() => {
    const byId = new Map<string, string>()
    for (const event of events) if (event.instructor_nombre) byId.set(entityKey(event.id_instructor), event.instructor_nombre)
    return [...byId].sort((a, b) => a[1].localeCompare(b[1], 'es'))
  }, [events])
  const listEvents = useMemo(() => {
    if (!activities) return upcomingEvents
    const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    const term = normalize(search.trim())
    return upcomingEvents.filter((event) =>
      (!instructorFilter || entityKey(event.id_instructor) === instructorFilter)
      && (!kindFilter || event.tipo_curso === kindFilter)
      && (!term || normalize([event.curso_nombre, event.curso_tema, event.instructor_nombre, event.sala_nombre].filter(Boolean).join(' ')).includes(term)))
  }, [activities, upcomingEvents, search, instructorFilter, kindFilter])


  useEffect(() => {
    let active = true
    getCalendarRooms()
      .then((loadedRooms) => {
        if (!active) return
        setRooms(loadedRooms)
        setMetadataError(null)
      })
      .catch((error: unknown) => { if (active) setMetadataError(calendarErrorMessage(error)) })
      .finally(() => { if (active) setLoadedMetadataKey(metadataRequestKey) })
    return () => { active = false }
  }, [metadataVersion, metadataRequestKey])

  useEffect(() => {
    let active = true
    const startedAt = performance.now()
    let loadingTimer: number | undefined
    getCalendarEvents(range.from, range.to, selectedRoomId)
      .then((loadedEvents) => {
        if (active) {
          setEvents(loadedEvents)
          setEventsError(null)
        }
      })
      .catch((error: unknown) => { if (active) setEventsError(calendarErrorMessage(error)) })
      .finally(() => {
        if (!active) return
        const minimumLoadingTime = import.meta.env.DEV ? 1000 : 0
        const remainingTime = Math.max(0, minimumLoadingTime - (performance.now() - startedAt))
        if (remainingTime === 0) setLoadedEventsKey(eventsRequestKey)
        else loadingTimer = window.setTimeout(() => { if (active) setLoadedEventsKey(eventsRequestKey) }, remainingTime)
      })
    return () => {
      active = false
      if (loadingTimer !== undefined) window.clearTimeout(loadingTimer)
    }
  }, [range, selectedRoomId, eventsRequestKey])

  function openManagement(event?: CalendarEvent, createEventAt?: string) {
    setSelectedDate(null)
    closeEvent()
    const calendarState: CalendarPageState = {
      view,
      monthDate: dateKey(monthDate),
      weekDate: dateKey(weekDate),
      roomId: selectedRoomId,
    }
    navigate('/calendario/gestionar', {
      state: {
        returnTo: `${location.pathname}${location.search}`,
        calendarState,
        ...(event ? { editEvent: event } : {}),
        ...(createEventAt ? { createEventAt } : {}),
      } satisfies CalendarNavigationState,
    })
  }

  // «Apuntarme» desde la tarjeta: la primera vez en una serie abre el detalle para elegir
  // entre esa clase o toda la serie; si no, se apunta directamente a esa clase.
  async function quickJoin(event: CalendarEvent) {
    if (event.id_horario_recurrente !== null && !event.serie_conocida) {
      setSelectedEvent(event)
      return
    }
    setJoiningKey(entityKey(event.id_curso_agendado))
    setJoinError(null)
    try {
      await joinCalendarEvent(event.id_curso_agendado, 'occurrence', 'ALUMNO')
      setEventsVersion((version) => version + 1)
    } catch (error: unknown) {
      setJoinError(calendarErrorMessage(error))
    } finally {
      setJoiningKey(null)
    }
  }

  async function confirmCancellationNotification(notification: CancellationNotification) {
    const noticeId = entityKey(notification.id_aviso)
    setAcknowledgingNoticeId(noticeId)
    try {
      await acknowledgeCancellationNotification(notification.id_aviso)
      const remaining = cancellationNotifications.filter((notice) => entityKey(notice.id_aviso) !== noticeId)
      setCancellationNotifications(remaining)
      onPendingCancellationNoticesChange?.(remaining.length)
      setNotificationError(null)
    } catch (error: unknown) {
      setNotificationError(calendarErrorMessage(error))
    } finally {
      setAcknowledgingNoticeId(null)
    }
  }

  if (metadataLoading && eventsLoading) {
    return <section className="w-full text-muted">Cargando agenda y salas…</section>
  }

  async function answerRequest(request: EventRequest, decision: 'ACEPTADO' | 'RECHAZADO') {
    const requestId = entityKey(request.id_curso_agendado)
    setBusyEventNoticeId(requestId)
    try {
      await respondToEventRequest(request.id_curso_agendado, decision)
      const requests = eventNotifications.requests.filter((item) => entityKey(item.id_curso_agendado) !== requestId)
      setEventNotifications({ ...eventNotifications, requests })
      onPendingEventNoticesChange?.(requests.length + eventNotifications.responses.length)
      setEventsVersion((version) => version + 1)
      setNotificationError(null)
    } catch (error: unknown) {
      setNotificationError(calendarErrorMessage(error))
    } finally {
      setBusyEventNoticeId(null)
    }
  }

  async function confirmEventResponse(notice: EventResponseNotice) {
    const noticeId = entityKey(notice.id_aviso)
    setBusyEventNoticeId(`response-${noticeId}`)
    try {
      await acknowledgeEventResponse(notice.id_aviso)
      const responses = eventNotifications.responses.filter((item) => entityKey(item.id_aviso) !== noticeId)
      setEventNotifications({ ...eventNotifications, responses })
      onPendingEventNoticesChange?.(eventNotifications.requests.length + responses.length)
      setNotificationError(null)
    } catch (error: unknown) {
      setNotificationError(calendarErrorMessage(error))
    } finally {
      setBusyEventNoticeId(null)
    }
  }

  const noticesAreCurrent = notificationOwnerId === (user?.studentId ?? null)

  return (
    <section className="w-full">
      {mobile ? <h1 className="sr-only">{activities ? 'Actividades' : 'Calendario'}</h1> : activities ? (
        <>
          <p className="mb-2 text-xs font-black tracking-[0.12em] text-red uppercase">Actividades</p>
          <h1 className="m-0 text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">Próximas clases y cursos</h1>
        </>
      ) : (
        <>
          <p className="mb-2 text-xs font-black tracking-[0.12em] text-red uppercase">Calendario</p>
          <h1 className="m-0 text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">Clases de la semana y del mes</h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-muted sm:mt-4">Por semana o por mes, y por sala. Las clases a la misma hora en salas distintas salen una al lado de la otra.</p>
        </>
      )}

      {notificationError ? <p className="mt-4 text-sm font-bold text-red-dark" role="alert">No se pudieron actualizar los avisos: {notificationError}</p> : null}
      {notificationOwnerId === user?.studentId && cancellationNotifications.length ? (
        <section className="mt-5 grid gap-3" aria-label="Avisos de clases canceladas">
          {cancellationNotifications.map((notification) => (
            <PanelCard key={entityKey(notification.id_aviso)} className="flex flex-col gap-3 border-l-4 border-red p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="m-0 text-xs font-black uppercase tracking-wide text-red-dark">Clase cancelada</p>
                <p className="mt-1 mb-0 font-bold text-ink">{notification.curso_nombre}</p>
                <p className="mt-1 mb-0 text-sm text-muted">
                  {formatCalendarDate(notification.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(notification.fecha_hora)}–{formatTime(notification.fecha_hora_fin)} · {notification.sala_nombre ?? 'Sin sala'}
                </p>
              </div>
              <button
                className={`${buttonClass} shrink-0 bg-red text-white hover:bg-red-dark disabled:opacity-60`}
                type="button"
                onClick={() => void confirmCancellationNotification(notification)}
                disabled={acknowledgingNoticeId === entityKey(notification.id_aviso)}
              >
                {acknowledgingNoticeId === entityKey(notification.id_aviso) ? 'Confirmando…' : 'Confirmar que la vi'}
              </button>
            </PanelCard>
          ))}
        </section>
      ) : null}

      {noticesAreCurrent && eventNotifications.requests.length ? (
        <section className="mt-5 grid gap-3" aria-label="Solicitudes de instructor">
          {eventNotifications.requests.map((request) => {
            const requestId = entityKey(request.id_curso_agendado)
            return (
              <PanelCard key={`request-${requestId}`} className="flex flex-col gap-3 border-l-4 border-gold p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="m-0 text-xs font-black uppercase tracking-wide text-red-dark">Solicitud como instructor</p>
                  <p className="mt-1 mb-0 font-bold text-ink">{request.curso_nombre}</p>
                  <p className="mt-1 mb-0 text-sm text-muted">
                    {formatCalendarDate(request.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(request.fecha_hora)}–{formatTime(request.fecha_hora_fin)} · {request.sala_nombre ?? 'Sin sala'}
                  </p>
                  <p className="mt-1 mb-0 text-sm text-muted">{request.organizador_nombre ?? 'La administración'} te ha asignado esta actividad. Los alumnos no la verán hasta que la aceptes; si la rechazas, se eliminará y se avisará a quien la creó.</p>
                  {request.descripcion ? <p className="mt-2 mb-0 whitespace-pre-wrap text-sm text-ink">{request.descripcion}</p> : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button className={`${buttonClass} bg-green-800 text-white disabled:opacity-60`} type="button" disabled={busyEventNoticeId !== null} onClick={() => void answerRequest(request, 'ACEPTADO')}>Aceptar</button>
                  <button className={`${buttonClass} border border-red text-red-dark disabled:opacity-60`} type="button" disabled={busyEventNoticeId !== null} onClick={() => void answerRequest(request, 'RECHAZADO')}>Rechazar</button>
                </div>
              </PanelCard>
            )
          })}
        </section>
      ) : null}

      {noticesAreCurrent && eventNotifications.responses.length ? (
        <section className="mt-5 grid gap-3" aria-label="Respuestas de instructores">
          {eventNotifications.responses.map((notice) => {
            const accepted = notice.decision === 'ACEPTADO'
            return (
              <PanelCard key={`response-${entityKey(notice.id_aviso)}`} className={`flex flex-col gap-3 border-l-4 p-4 sm:flex-row sm:items-center sm:justify-between ${accepted ? 'border-green-800' : 'border-red'}`}>
                <div>
                  <p className="m-0 text-xs font-black uppercase tracking-wide text-red-dark">{accepted ? 'Actividad aceptada' : 'Actividad rechazada'}</p>
                  <p className="mt-1 mb-0 font-bold text-ink">{notice.curso_nombre}</p>
                  <p className="mt-1 mb-0 text-sm text-muted">
                    {formatCalendarDate(notice.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(notice.fecha_hora)}–{formatTime(notice.fecha_hora_fin)} · {notice.sala_nombre ?? 'Sin sala'}
                  </p>
                  <p className="mt-1 mb-0 text-sm text-muted">{accepted ? `${notice.instructor_nombre} ha aceptado la actividad y ya es visible para los alumnos.` : `${notice.instructor_nombre} ha rechazado la actividad y se ha eliminado.`}</p>
                </div>
                <button className={`${buttonClass} shrink-0 border border-line bg-white text-muted disabled:opacity-60`} type="button" disabled={busyEventNoticeId !== null} onClick={() => void confirmEventResponse(notice)}>
                  {busyEventNoticeId === `response-${entityKey(notice.id_aviso)}` ? 'Confirmando…' : 'Confirmar que lo vi'}
                </button>
              </PanelCard>
            )
          })}
        </section>
      ) : null}

      {metadataError ? (
        <PanelCard className="mt-5 p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{metadataError}</p>
          <button className={`${buttonClass} mt-3 border border-line text-red-dark`} type="button" onClick={() => setMetadataVersion((version) => version + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}

      {mobile ? (
        <div className="grid gap-3">
          <div className="flex items-center gap-2">
            {activities ? (showMineToggle ? (
              <div className="grid flex-1 grid-cols-2 rounded-full border border-line bg-paper p-1" role="group" aria-label="Qué actividades ver">
                {([[true, 'Mis clases'], [false, 'Todas']] as const).map(([value, label]) => (
                  <button key={label} className={`min-h-9 rounded-full text-sm font-bold ${mineOnly === value ? 'bg-red text-white' : 'text-muted'}`} type="button" onClick={() => setMineOnly(value)} aria-pressed={mineOnly === value}>{label}</button>
                ))}
              </div>
            ) : <span className="flex-1" />) : (
              <div className="grid flex-1 grid-cols-2 rounded-full border border-line bg-paper p-1" role="group" aria-label="Vista de calendario">
                {([['week', 'Semana'], ['month', 'Mes']] as const).map(([value, label]) => (
                  <button key={value} className={`min-h-9 rounded-full text-sm font-bold ${view === value ? 'bg-red text-white' : 'text-muted'}`} type="button" onClick={() => setView(value)} aria-pressed={view === value}>{label}</button>
                ))}
              </div>
            )}
            {canManage ? <button className="grid size-11 shrink-0 place-items-center rounded-full bg-red text-xl font-bold text-white" type="button" aria-label="Programar una clase" onClick={() => openManagement()}>+</button> : null}
          </div>
          <div className={`flex items-center gap-2 ${activities ? 'hidden' : ''}`}>
            <SelectField aria-label="Sala" wrapperClassName="min-w-0 flex-1" className="min-h-10 text-sm" value={selectedRoomId ?? ''} onChange={(event) => setSelectedRoomId(event.target.value || null)}>
              <option value="">Todas las salas</option>
              {rooms.map((room) => <option key={entityKey(room.id_sala)} value={entityKey(room.id_sala)}>{room.nombre}{room.activo ? '' : ' · Inactiva'}</option>)}
            </SelectField>
            {view !== 'upcoming' ? (
              <div className="flex shrink-0 items-center gap-1">
                <button className="size-10 rounded-full border border-line bg-paper font-bold text-red-dark" type="button" onClick={() => view === 'month' ? setMonthDate((date) => addMonths(date, -1)) : setWeekDate((date) => addDays(date, -7))} aria-label={view === 'month' ? 'Mes anterior' : 'Semana anterior'}>‹</button>
                {/* Mes (o semana) y, debajo, el año: así enero de un año no se confunde con el de otro. */}
                <strong className="grid min-w-24 text-center text-sm leading-tight text-ink">
                  <span className="first-letter:uppercase">{view === 'month' ? formatCalendarDate(dateKey(monthDate), { month: 'long' }) : `${formatCalendarDate(weekKeys[0] ?? today.date, { day: 'numeric', month: 'short' })}–${formatCalendarDate(weekKeys[6] ?? today.date, { day: 'numeric', month: 'short' })}`}</span>
                  <span className="text-xs font-bold text-muted">{(view === 'month' ? dateKey(monthDate) : weekKeys[6] ?? today.date).slice(0, 4)} · {chineseZodiac(view === 'month' ? dateKey(monthDate) : weekKeys[6] ?? today.date)}</span>
                </strong>
                <button className="size-10 rounded-full border border-line bg-paper font-bold text-red-dark" type="button" onClick={() => view === 'month' ? setMonthDate((date) => addMonths(date, 1)) : setWeekDate((date) => addDays(date, 7))} aria-label={view === 'month' ? 'Mes siguiente' : 'Semana siguiente'}>›</button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
      <div className="mt-7 flex flex-wrap items-center gap-3">
        {activities ? (showMineToggle ? (
          <div className="grid w-full grid-cols-2 rounded-full border border-line bg-paper p-1 sm:inline-flex sm:w-fit" role="group" aria-label="Qué actividades ver">
            {([[true, 'Mis clases'], [false, 'Todas']] as const).map(([value, label]) => (
              <button key={label} className={`${buttonClass} ${mineOnly === value ? 'bg-red text-white' : 'text-muted'}`} type="button" onClick={() => setMineOnly(value)} aria-pressed={mineOnly === value}>{label}</button>
            ))}
          </div>
        ) : null) : (
          <div className="grid w-full grid-cols-2 rounded-full border border-line bg-paper p-1 sm:inline-flex sm:w-fit" role="group" aria-label="Vista de calendario">
            {([['week', 'Semana'], ['month', 'Mes']] as const).map(([value, label]) => (
              <button key={value} className={`${buttonClass} ${view === value ? 'bg-red text-white' : 'text-muted'}`} type="button" onClick={() => setView(value)} aria-pressed={view === value}>{label}</button>
            ))}
          </div>
        )}
        {canManage ? <button className={`${buttonClass} w-full bg-red text-white hover:bg-red-dark sm:w-auto`} type="button" onClick={() => openManagement()}>+ Programar clases</button> : null}
        <label className={`grid w-full gap-2 text-sm font-bold text-muted sm:flex sm:w-auto sm:items-center ${activities ? 'hidden' : ''}`}>
          Filtrar por sala
          <SelectField wrapperClassName="w-full sm:w-48" value={selectedRoomId ?? ''} onChange={(event) => setSelectedRoomId(event.target.value || null)}>
            <option value="">Todas las salas</option>
            {rooms.map((room) => <option key={entityKey(room.id_sala)} value={entityKey(room.id_sala)}>{room.nombre}{room.activo ? '' : ' · Inactiva'}</option>)}
          </SelectField>
        </label>
        {eventsLoading ? <span className="text-sm text-muted" role="status" aria-live="polite">Actualizando…</span> : null}
        {view !== 'upcoming' ? (
          <div className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 sm:ml-auto sm:w-auto">
            <button className="size-11 rounded-soft border border-line bg-paper font-bold text-red-dark" type="button" onClick={() => view === 'month' ? setMonthDate((date) => addMonths(date, -1)) : setWeekDate((date) => addDays(date, -7))} aria-label={view === 'month' ? 'Mes anterior' : 'Semana anterior'}>←</button>
            <strong className="grid text-center text-sm text-ink sm:text-base"><span className="first-letter:uppercase">{view === 'month' ? monthTitle : weekTitle}</span><span className="text-xs font-bold text-muted">Año del {chineseZodiac(view === 'month' ? dateKey(monthDate) : weekKeys[6] ?? today.date)}</span></strong>
            <button className="size-11 rounded-soft border border-line bg-paper font-bold text-red-dark" type="button" onClick={() => view === 'month' ? setMonthDate((date) => addMonths(date, 1)) : setWeekDate((date) => addDays(date, 7))} aria-label={view === 'month' ? 'Mes siguiente' : 'Semana siguiente'}>→</button>
          </div>
        ) : null}
      </div>

      )}


      {activities ? (
        <div className="mt-3 grid gap-2 lg:mt-4" role="group" aria-label="Filtros de actividades">
          <input className="min-h-11 rounded-soft border border-line bg-white px-3 text-base text-ink" type="search" placeholder="Buscar clase, curso o instructor" aria-label="Buscar actividad" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <SelectField aria-label="Fechas" className="min-h-10 text-sm" value={String(upcomingDays)} onChange={(event) => setUpcomingDays(Number(event.target.value))}>
              <option value="7">Esta semana</option>
              <option value="30">Próximos 30 días</option>
              <option value="90">Próximos 3 meses</option>
            </SelectField>
            <SelectField aria-label="Instructor" className="min-h-10 text-sm" value={instructorFilter} onChange={(event) => setInstructorFilter(event.target.value)}>
              <option value="">Todos los instructores</option>
              {instructorOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </SelectField>
            <SelectField aria-label="Tipo" className="min-h-10 text-sm" value={kindFilter} onChange={(event) => setKindFilter(event.target.value as typeof kindFilter)}>
              <option value="">Clases y cursos</option>
              <option value="HABITUAL">Solo clases</option>
              <option value="CURSO_ESPECIAL">Solo cursos especiales</option>
            </SelectField>
            <SelectField aria-label="Sala" className="min-h-10 text-sm" value={selectedRoomId ?? ''} onChange={(event) => setSelectedRoomId(event.target.value || null)}>
              <option value="">Todas las salas</option>
              {rooms.map((room) => <option key={entityKey(room.id_sala)} value={entityKey(room.id_sala)}>{room.nombre}{room.activo ? '' : ' · Inactiva'}</option>)}
            </SelectField>
          </div>
        </div>
      ) : null}
      {mobile ? null : <p className="mt-3 text-xs text-muted">Un clic en una actividad muestra u oculta su descripción; un clic fuera la oculta y doble clic abre el detalle. Con teclado: Espacio para alternar la descripción, Escape para contraerla y Enter para el detalle.</p>}
      {joinError ? <p className="mt-3 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{joinError}</p> : null}

      {eventsError ? (
        <PanelCard className="mt-5 p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{eventsError}</p>
          <button className={`${buttonClass} mt-3 border border-line text-red-dark`} type="button" onClick={() => setEventsVersion((version) => version + 1)}>Reintentar</button>
        </PanelCard>
      ) : null}

      {mobile ? (
        <div className="mt-4">
          {eventsLoading && !events.length ? <p className="text-sm text-muted">Cargando clases…</p> : view === 'month' ? (
            <MobileMonth
              events={events}
              monthKeys={monthKeys}
              monthIndex={monthDate.getUTCMonth()}
              todayKey={today.date}
              selectedDay={monthKeys.includes(monthDay) && dateFromKey(monthDay).getUTCMonth() === monthDate.getUTCMonth() ? monthDay : (monthKeys.find((day) => dateFromKey(day).getUTCMonth() === monthDate.getUTCMonth()) ?? monthDay)}
              onSelectDay={setMonthDay}
              instructorId={user?.instructorId}
              onOpen={setSelectedEvent}
              onJoin={canParticipate ? (event) => void quickJoin(event) : undefined}
              busyKey={joiningKey}
            />
          ) : (
            <MobileAgenda
              events={view === 'week' ? [...events].sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora)) : listEvents}
              todayKey={today.date}
              hasMore={!activities && view === 'upcoming' && upcomingDays < 90}
              onMore={() => setUpcomingDays((days) => Math.min(90, days + 30))}
              instructorId={user?.instructorId}
              onOpen={setSelectedEvent}
              onJoin={canParticipate ? (event) => void quickJoin(event) : undefined}
              busyKey={joiningKey}
            />
          )}
        </div>
      ) : view === 'week' ? (
        <PanelCard className="mt-5 p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="m-0 text-xl font-bold text-ink">Horario semanal</h2><p className="mt-1 text-sm text-muted">{mobile ? 'Actividades ordenadas por día y hora.' : 'Los bloques simultáneos se distribuyen en columnas paralelas.'}</p></div>
            <span className="rounded-full bg-red/10 px-3 py-1 text-sm font-bold text-red-dark">{events.length} actividades</span>
          </div>
          {eventsLoading && !events.length ? <p className="text-sm text-muted">Cargando actividades…</p> : <WeekSchedule mobile={mobile} events={events} weekKeys={weekKeys} instructorId={user?.instructorId} onSelectDay={setSelectedDate} onSelectEvent={setSelectedEvent} onCreateEvent={canManage ? (day, time) => openManagement(undefined, `${day}T${time}`) : undefined} />}
        </PanelCard>
      ) : view === 'month' ? (
        <PanelCard className="mt-5 w-full overflow-x-auto overflow-y-clip p-4 md:p-5">
          <div className={mobile ? '' : 'min-w-[58rem]'}>
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted md:gap-2 md:text-sm">{weekdays.map((day) => <span key={day.value}>{day.label}</span>)}</div>
            <div className="grid grid-cols-7 gap-1 md:gap-2">
              {monthKeys.map((day) => {
                const dayActivities = dayEvents(events, day)
                const outsideMonth = dateFromKey(day).getUTCMonth() !== monthDate.getUTCMonth()
                if (mobile) {
                  return (
                    <button key={day} className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-soft border py-1 ${outsideMonth ? 'border-line/70 bg-canvas/45 text-muted' : 'border-line bg-white/60 text-ink'} ${day === today.date ? 'ring-2 ring-gold' : ''}`} type="button" aria-label={`${formatCalendarDate(day, { day: 'numeric', month: 'long' })}, ${dayActivities.length} ${dayActivities.length === 1 ? 'actividad' : 'actividades'}`} onClick={() => setSelectedDate(day)}>
                      <span className="text-sm font-bold">{formatCalendarDate(day, { day: 'numeric' })}</span>
                      {dayActivities.length ? <span className="text-[0.6rem] font-bold text-red-dark">{dayActivities.length} act.</span> : <span className="h-4" aria-hidden="true" />}
                    </button>
                  )
                }
                return (
                  <article key={day} className={`min-h-36 rounded-soft border p-2 ${outsideMonth ? 'border-line/70 bg-canvas/45 text-muted' : 'border-line bg-white/60 text-ink'}`}>
                    <div className="flex items-center justify-between gap-1">
                      <button className="font-bold hover:text-red-dark" type="button" onClick={() => setSelectedDate(day)}>{formatCalendarDate(day, { day: 'numeric' })}</button>
                      {canManage ? <button className="grid size-6 place-items-center rounded-full text-sm font-black text-red-dark hover:bg-red/10" type="button" aria-label={`Crear actividad el ${formatCalendarDate(day, { day: 'numeric', month: 'long' })}`} onClick={() => openManagement(undefined, `${day}T18:30`)}>+</button> : null}
                    </div>
                    <div className="mt-2 grid gap-1">
                      {dayActivities.slice(0, 3).map((activity) => (
                        <EventCardButton key={entityKey(activity.id_curso_agendado)} event={activity} className={`rounded-full border px-2 py-1 text-left text-[0.68rem] font-bold ${eventColor(activity).border} ${isCurrentInstructor(activity, user?.instructorId) ? 'ring-2 ring-ink ring-offset-1' : ''} ${activity.activo ? `${eventColor(activity).surface} ${eventColor(activity).text}` : 'bg-line text-muted'}`} onSelect={() => setSelectedEvent(activity)}>
                          <span className={`block truncate ${!activity.activo ? 'line-through' : ''}`}>{eventTimeRangeForDay(activity, day)} {activity.curso_nombre} · {eventRoom(activity)}</span>
                        </EventCardButton>
                      ))}
                      {dayActivities.length > 3 ? <button className="text-left text-xs font-bold text-red-dark" type="button" onClick={() => setSelectedDate(day)}>+{dayActivities.length - 3} más</button> : null}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </PanelCard>
      ) : (
        <PanelCard className="mt-5 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="m-0 text-xl font-bold text-ink">{showMineToggle && mineOnly ? 'Mis próximas clases' : 'Próximas actividades'}</h2><p className="mt-1 text-sm text-muted">Clases y cursos de los próximos 90 días.</p></div>
            <span className="rounded-full bg-red/10 px-3 py-1 text-sm font-bold text-red-dark">{listEvents.length}</span>
          </div>
          {!listEvents.length ? <p className="mt-5 text-sm text-muted">{showMineToggle && mineOnly ? 'No tienes clases con estos filtros. Mira «Todas».' : 'No hay clases con estos filtros.'}</p> : (
            <ul className="mt-4 grid divide-y divide-line">
              {listEvents.map((event) => (
                <li key={entityKey(event.id_curso_agendado)} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                  <EventCardButton event={event} className="text-left" onSelect={() => setSelectedEvent(event)}>
                    <span className="flex items-start gap-3">
                      <span className={`mt-1.5 size-3 shrink-0 rounded-full ${eventColor(event).marker} ${isCurrentInstructor(event, user?.instructorId) ? 'ring-2 ring-ink ring-offset-2' : ''}`} aria-hidden="true" />
                      <span><strong className="block text-base text-ink">{event.curso_nombre}</strong>
                      <span className="mt-1 block text-sm text-muted">{event.curso_tema} · {event.instructor_nombre} · {eventRoom(event)}</span>
                      </span>
                    </span>
                  </EventCardButton>
                  <time className="shrink-0 text-sm font-bold text-red-dark">{formatCalendarDate(event.fecha_hora.slice(0, 10), { day: 'numeric', month: 'short' })} · {eventTimeRange(event)}</time>
                  {mobile ? <button className={`${buttonClass} border border-line text-red-dark`} type="button" aria-label={`Abrir actividad: ${event.curso_nombre}`} onClick={() => setSelectedEvent(event)}>Abrir actividad →</button> : null}
                </li>
              ))}
            </ul>
          )}
        </PanelCard>
      )}

      {selectedDate ? (
        <div className="fixed inset-0 z-20 grid place-items-center bg-ink/55 p-4" role="presentation" onClick={() => setSelectedDate(null)}>
          <div className="w-full max-w-3xl" role="dialog" aria-modal="true" aria-labelledby="selected-day-title" onClick={(event) => event.stopPropagation()}>
            <PanelCard className="max-h-[88vh] overflow-y-auto p-5 shadow-xl md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div><p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Agenda del día</p><h2 id="selected-day-title" className="mt-2 text-2xl font-bold capitalize text-ink">{formatCalendarDate(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2></div>
                <button className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-lg font-bold text-red-dark" type="button" onClick={() => setSelectedDate(null)} aria-label="Cerrar detalle del día">×</button>
              </div>
              {!activitiesForSelectedDate.length ? <p className="mt-5 text-sm text-muted">No hay actividades para este día y filtro.</p> : (
                <div className="mt-5 grid gap-3">
                  {activitiesForSelectedDate.map((event) => (
                    <article key={entityKey(event.id_curso_agendado)} className={`rounded-soft border ${eventColor(event).border} ${isCurrentInstructor(event, user?.instructorId) ? 'ring-2 ring-ink ring-offset-1' : ''} ${eventColor(event).surface} p-4`}>
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <h3 className="m-0"><EventCardButton event={event} className="text-left" onSelect={() => { setSelectedDate(null); setSelectedEvent(event) }}><span className="block text-base font-bold text-ink">{event.curso_nombre}</span></EventCardButton></h3>
                          <p className="mt-1 text-sm text-muted">{event.curso_tema} · {event.instructor_nombre}</p>
                          <p className="mt-1 text-sm font-bold text-red-dark">{eventTimeRange(event)} · {eventRoom(event)}</p>
                          <p className="mt-1 text-xs text-muted">{event.tipo_curso === 'HABITUAL' ? 'Clase habitual' : 'Curso especial'}{event.id_horario_recurrente ? ' · Regla semanal' : ''}{event.modificado_manualmente ? ' · Cambiada' : ''}</p>
                        </div>
                        <div className="grid justify-items-start gap-2">
                          <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${event.activo ? 'bg-green-100 text-green-800' : 'bg-line text-muted'}`}>{event.activo ? 'Activa' : 'Cancelada'}</span>
                          {mobile ? <button className={`${buttonClass} border border-line text-red-dark`} type="button" aria-label={`Abrir actividad: ${event.curso_nombre}`} onClick={() => { setSelectedDate(null); setSelectedEvent(event) }}>Abrir actividad →</button> : null}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {canManage ? <button className={`${buttonClass} mt-5 bg-red text-white`} type="button" onClick={() => openManagement(undefined, `${selectedDate}T18:30`)}>Crear actividad para este día</button> : null}
            </PanelCard>
          </div>
        </div>
      ) : null}

      {shownEvent ? (
        // Móvil: el detalle ocupa, opaco, el hueco entre la cabecera y el menú (que siguen ahí) y se
        // cierra con «‹ Atrás» abajo a la derecha, donde llega el pulgar.
        // Ordenador: ventana centrada (se cierra con × o tocando fuera).
        <div className={mobile ? 'fixed inset-x-0 top-[var(--app-header-h,4rem)] bottom-[var(--app-nav-h,4.5rem)] z-20 overflow-y-auto overscroll-contain bg-canvas' : 'fixed inset-0 z-50 grid place-items-center bg-ink/55 p-4'} role="presentation" onClick={mobile ? undefined : closeEvent}>
          <div className={mobile ? 'w-full' : 'w-full max-w-2xl'} role="dialog" aria-modal={!mobile} aria-labelledby="selected-event-title" onClick={(event) => event.stopPropagation()}>
            {mobile ? (
              <button className="fixed right-4 bottom-[calc(var(--app-nav-h,4.5rem)+1rem)] z-10 flex min-h-12 items-center gap-1.5 rounded-full bg-sidebar pr-5 pl-3.5 font-bold text-cream shadow-lg shadow-ink/30" type="button" onClick={closeEvent}>
                <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                Atrás
              </button>
            ) : null}
            <PanelCard className={mobile ? 'rounded-none! border-0! bg-transparent! p-4 pb-24 shadow-none!' : 'max-h-[88vh] overflow-y-auto p-5 shadow-xl md:p-6'}>
              <span className={`block h-1.5 rounded-full ${eventColor(shownEvent).marker} ${shownEvent.activo ? '' : 'opacity-40'}`} aria-hidden="true" />
              <div className="mt-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 id="selected-event-title" className="m-0 text-2xl font-bold text-ink">{shownEvent.curso_nombre}</h2>
                  <p className="m-0 mt-1 font-bold text-red-dark first-letter:uppercase">{formatCalendarDate(shownEvent.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'short' })} · {eventTimeRange(shownEvent)}</p>
                </div>
                {mobile ? null : <button className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-lg font-bold text-red-dark" type="button" onClick={closeEvent} aria-label="Cerrar">×</button>}
              </div>
              {editScope ? (
                <div className="mt-5">
                  <EventEditor
                    key={`${editScope}-${entityKey(shownEvent.id_curso_agendado)}`}
                    event={shownEvent}
                    scope={editScope}
                    canEditParticipation={canEditParticipation}
                    onClose={() => setEditing(null)}
                    onDone={(text) => {
                      setEditing(null)
                      setEventNotice({ eventKey: shownEventKey, text })
                      setEventsVersion((version) => version + 1)
                    }}
                  />
                </div>
              ) : (
              <div className="mt-5 grid gap-3 text-sm">
                {shownNotice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{shownNotice}</p> : null}
                {!shownEvent.activo ? <p className="m-0 rounded-soft bg-line p-3 font-bold text-muted">Esta clase está cancelada.</p> : null}
                {shownEvent.activo && shownEvent.estado_instructor === 'PENDIENTE' ? <p className="m-0 rounded-soft bg-gold/20 p-3 font-bold text-ink">Pendiente de que el instructor la acepte.</p> : null}
                {/* Lo principal destacado (sala e instructor) y, debajo y más discreto, cuándo se repite. */}
                <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-soft border border-line bg-line">
                  <div className="bg-paper p-3"><dt className="text-xs font-bold uppercase tracking-wide text-muted">Sala</dt><dd className="m-0 mt-1 text-base font-bold text-ink">{eventRoom(shownEvent)}</dd></div>
                  <div className="bg-paper p-3"><dt className="text-xs font-bold uppercase tracking-wide text-muted">Instructor</dt><dd className="m-0 mt-1 text-base font-bold text-ink">{isCurrentInstructor(shownEvent, user?.instructorId) ? 'Tú' : shownEvent.instructor_nombre}</dd></div>
                </dl>
                <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                  <span aria-hidden="true">↻</span>
                  {shownEvent.id_horario_recurrente ? `Se repite cada ${formatCalendarDate(shownEvent.fecha_hora.slice(0, 10), { weekday: 'long' })}` : shownEvent.tipo_curso === 'HABITUAL' ? 'Clase suelta, no se repite' : 'Curso especial'}
                  {canManage && shownEvent.modificado_manualmente ? <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-bold text-ink">Cambiada</span> : null}
                </p>
                {shownEvent.descripcion ? <section><h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Sobre esta clase</h3><p className="m-0 mt-1 whitespace-pre-wrap leading-6 text-ink">{shownEvent.descripcion}</p></section> : null}
                {shownEvent.curso_descripcion || shownEvent.curso_tema ? (
                  <section>
                    <h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Sobre el curso</h3>
                    <p className="m-0 mt-1 whitespace-pre-wrap leading-6 text-ink">{shownEvent.curso_descripcion || shownEvent.curso_tema}</p>
                  </section>
                ) : null}
                <EventParticipation
                  key={`participation-${shownEventKey}`}
                  event={shownEvent}
                  canParticipate={canParticipate}
                  canChooseInstructorRole={user?.role === 'INSTRUCTOR'}
                  isTitular={isCurrentInstructor(shownEvent, user?.instructorId)}
                  canSeeParticipants={canManage}
                  hasStarted={shownEvent.fecha_hora <= today.dateTime}
                  onChanged={() => setEventsVersion((version) => version + 1)}
                />
              </div>
              )}
              {editScope || !((canManage && shownEvent.puede_modificar) || (user?.role === 'ADMIN' && !shownEvent.activo) || deleteError) ? null : (
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                {mobile && canManage && shownEvent.puede_modificar ? (
                  // En el móvil, editar y cancelar quedan en «⋯ Más» para que la ficha quede limpia.
                  <details className="w-full">
                    <summary className="w-fit cursor-pointer list-none rounded-full border border-line px-4 py-2 text-sm font-bold text-ink">⋯ Más</summary>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button className={`${buttonClass} bg-red text-white`} type="button" onClick={() => { setEventNotice(null); setEditing({ eventKey: shownEventKey, scope: 'event' }) }}>{shownEvent.id_horario_recurrente ? 'Editar esta clase' : 'Editar clase'}</button>
                      {!shownEvent.activo ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => void restoreEvent(shownEvent)}>Recuperar clase</button> : null}
                      {shownEvent.activo && shownEvent.id_horario_recurrente ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => { setEventNotice(null); setEditing({ eventKey: shownEventKey, scope: 'rule' }) }}>Editar horario habitual</button> : null}
                      {user?.role === 'ADMIN' && !shownEvent.activo ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => void deleteEvent(shownEvent)}>Eliminar actividad</button> : null}
                    </div>
                  </details>
                ) : null}
                {!mobile && canManage && shownEvent.puede_modificar ? <button className={`${buttonClass} bg-red text-white`} type="button" onClick={() => { setEventNotice(null); setEditing({ eventKey: shownEventKey, scope: 'event' }) }}>{shownEvent.id_horario_recurrente ? 'Editar esta clase' : 'Editar clase'}</button> : null}
                {!mobile && canManage && shownEvent.puede_modificar && !shownEvent.activo ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => void restoreEvent(shownEvent)}>Recuperar clase</button> : null}
                {!mobile && canManage && shownEvent.puede_modificar && shownEvent.activo && shownEvent.id_horario_recurrente ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => { setEventNotice(null); setEditing({ eventKey: shownEventKey, scope: 'rule' }) }}>Editar horario habitual</button> : null}
                {!mobile && user?.role === 'ADMIN' && !shownEvent.activo ? <button className={`${buttonClass} border border-red text-red-dark`} type="button" onClick={() => void deleteEvent(shownEvent)}>Eliminar actividad</button> : null}
                {deleteError ? <p className="m-0 w-full text-sm font-bold text-red-dark" role="alert">{deleteError}</p> : null}
              </div>
              )}
            </PanelCard>
          </div>
        </div>
      ) : null}
    </section>
  )
}
