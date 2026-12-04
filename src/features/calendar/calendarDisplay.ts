import type { CalendarEvent } from './calendarApi'
import { entityKey } from './calendarApi'
import { eventOverlapsDay, formatCalendarDate, formatTime } from './calendarDate'

// Funciones de presentación compartidas por el calendario de ordenador y el del móvil.
export const courseColors = [
  { surface: 'bg-red/10', border: 'border-red/25', text: 'text-red-dark', marker: 'bg-red' },
  { surface: 'bg-gold/20', border: 'border-gold/50', text: 'text-ink', marker: 'bg-gold' },
  { surface: 'bg-green-100', border: 'border-green-200', text: 'text-green-900', marker: 'bg-green-600' },
  { surface: 'bg-blue-100', border: 'border-blue-200', text: 'text-blue-900', marker: 'bg-blue-600' },
  { surface: 'bg-purple-100', border: 'border-purple-200', text: 'text-purple-900', marker: 'bg-purple-600' },
  { surface: 'bg-orange-100', border: 'border-orange-200', text: 'text-orange-900', marker: 'bg-orange-600' },
  { surface: 'bg-teal-100', border: 'border-teal-200', text: 'text-teal-900', marker: 'bg-teal-600' },
]

export function courseColor(courseId: CalendarEvent['id_curso']) {
  let hash = 2_166_136_261
  for (const character of entityKey(courseId)) hash = Math.imul(hash ^ character.charCodeAt(0), 16_777_619)
  return courseColors[(hash >>> 0) % courseColors.length]!
}

export function isCurrentInstructor(event: CalendarEvent, instructorId: number | null | undefined) {
  return instructorId !== null && instructorId !== undefined && entityKey(event.id_instructor) === entityKey(instructorId)
}

export function eventTimeRange(event: CalendarEvent) {
  const startDate = event.fecha_hora.slice(0, 10)
  const endDate = event.fecha_hora_fin.slice(0, 10)
  if (startDate === endDate) return `${formatTime(event.fecha_hora)}–${formatTime(event.fecha_hora_fin)}`
  return `${formatCalendarDate(startDate, { day: 'numeric', month: 'short' })} ${formatTime(event.fecha_hora)} – ${formatCalendarDate(endDate, { day: 'numeric', month: 'short' })} ${formatTime(event.fecha_hora_fin)}`
}

export function eventTimeRangeForDay(event: CalendarEvent, day: string) {
  const startDate = event.fecha_hora.slice(0, 10)
  const endDate = event.fecha_hora_fin.slice(0, 10)
  if (startDate === endDate) return `${formatTime(event.fecha_hora)}–${formatTime(event.fecha_hora_fin)}`
  if (day === startDate) return `Desde ${formatTime(event.fecha_hora)}`
  if (day === endDate) return `Hasta ${formatTime(event.fecha_hora_fin)}`
  return 'Durante el día'
}

export function eventRoom(event: CalendarEvent) {
  return event.sala_nombre ?? 'Sala sin asignar'
}

export function dayEvents(events: CalendarEvent[], day: string) {
  return events.filter((event) => eventOverlapsDay(event, day))
}

