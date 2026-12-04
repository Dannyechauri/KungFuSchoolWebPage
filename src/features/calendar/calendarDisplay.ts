import type { CalendarEvent } from './calendarApi'
import { entityKey } from './calendarApi'
import { eventOverlapsDay, formatCalendarDate, formatTime } from './calendarDate'

// Funciones de presentación compartidas por el calendario de ordenador y el del móvil.
// Colores por la luz del día (hora de inicio): de un vistazo se ve si una clase es de mañana,
// mediodía, tarde o noche. Los cursos especiales van en verde jade, para que contrasten.
export type DayPart = 'morning' | 'midday' | 'afternoon' | 'night' | 'special'

export const dayPartColors: Record<DayPart, { label: string; surface: string; border: string; text: string; marker: string }> = {
  morning: { label: 'Mañana', surface: 'bg-[#fdf3cf]', border: 'border-[#f2b705]/60', text: 'text-[#6b4f00]', marker: 'bg-[#f2b705]' },
  midday: { label: 'Mediodía', surface: 'bg-[#fde6d2]', border: 'border-[#ef7d1a]/60', text: 'text-[#8a3f00]', marker: 'bg-[#ef7d1a]' },
  afternoon: { label: 'Tarde', surface: 'bg-[#f9dde7]', border: 'border-[#c8457a]/60', text: 'text-[#7c1f47]', marker: 'bg-[#c8457a]' },
  night: { label: 'Noche', surface: 'bg-[#e0e4f7]', border: 'border-[#3f51b5]/60', text: 'text-[#25306e]', marker: 'bg-[#3f51b5]' },
  special: { label: 'Curso especial', surface: 'bg-[#d5f3e6]', border: 'border-[#0e9f6e]/60', text: 'text-[#065f46]', marker: 'bg-[#0e9f6e]' },
}

export const dayPartOrder: DayPart[] = ['morning', 'midday', 'afternoon', 'night', 'special']

export function dayPart(event: Pick<CalendarEvent, 'tipo_curso' | 'fecha_hora'>): DayPart {
  if (event.tipo_curso === 'CURSO_ESPECIAL') return 'special'
  const hour = Number(event.fecha_hora.slice(11, 13))
  return hour < 12 ? 'morning' : hour < 16 ? 'midday' : hour < 20 ? 'afternoon' : 'night'
}

export function eventColor(event: Pick<CalendarEvent, 'tipo_curso' | 'fecha_hora'>) {
  return dayPartColors[dayPart(event)]
}

/** Dura más de un día (p. ej. un curso especial de sábado a domingo). */
export function isMultiDay(event: Pick<CalendarEvent, 'fecha_hora' | 'fecha_hora_fin'>) {
  return event.fecha_hora.slice(0, 10) !== event.fecha_hora_fin.slice(0, 10)
}

/** Leyenda de una línea con los colores. */
export const colorLegend = dayPartOrder.map((part) => ({ part, ...dayPartColors[part] }))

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

