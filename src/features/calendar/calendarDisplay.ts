import type { CalendarEvent } from './calendarApi'
import { entityKey } from './calendarApi'
import { eventOverlapsDay, formatCalendarDate, formatTime } from './calendarDate'

// Funciones de presentación compartidas por el calendario de ordenador y el del móvil.
// Colores por la luz del día (hora de inicio): de un vistazo se ve si una clase es de mañana,
// mediodía, tarde o noche. Cada franja tiene varios tonos para que dos clases a la misma hora no
// se confundan (el tono sale del curso). Los cursos especiales van en verdes, para que contrasten.
export type DayPart = 'morning' | 'midday' | 'afternoon' | 'night' | 'special'

type Shade = { surface: string; border: string; text: string; marker: string }

// Clases literales para que Tailwind las genere.
const shades: Record<DayPart, Shade[]> = {
  morning: [
    { surface: 'bg-[#f2c12e]/20', border: 'border-[#f2c12e]/70', text: 'text-[#6b4f00]', marker: 'bg-[#f2c12e]' },
    { surface: 'bg-[#e39a0b]/20', border: 'border-[#e39a0b]/70', text: 'text-[#6b4300]', marker: 'bg-[#e39a0b]' },
    { surface: 'bg-[#b9b12a]/20', border: 'border-[#b9b12a]/70', text: 'text-[#4f4a00]', marker: 'bg-[#b9b12a]' },
  ],
  midday: [
    { surface: 'bg-[#f28a2e]/20', border: 'border-[#f28a2e]/70', text: 'text-[#7a3a00]', marker: 'bg-[#f28a2e]' },
    { surface: 'bg-[#d95f18]/20', border: 'border-[#d95f18]/70', text: 'text-[#6e2a00]', marker: 'bg-[#d95f18]' },
    { surface: 'bg-[#f0a868]/25', border: 'border-[#f0a868]/80', text: 'text-[#7a3a00]', marker: 'bg-[#f0a868]' },
  ],
  afternoon: [
    { surface: 'bg-[#d9467a]/15', border: 'border-[#d9467a]/60', text: 'text-[#7c1f47]', marker: 'bg-[#d9467a]' },
    { surface: 'bg-[#a8295e]/15', border: 'border-[#a8295e]/60', text: 'text-[#6a1638]', marker: 'bg-[#a8295e]' },
    { surface: 'bg-[#e88aa8]/20', border: 'border-[#e88aa8]/70', text: 'text-[#7c1f47]', marker: 'bg-[#e88aa8]' },
    { surface: 'bg-[#a052a8]/15', border: 'border-[#a052a8]/60', text: 'text-[#5a2363]', marker: 'bg-[#a052a8]' },
  ],
  night: [
    { surface: 'bg-[#3f51b5]/15', border: 'border-[#3f51b5]/60', text: 'text-[#25306e]', marker: 'bg-[#3f51b5]' },
    { surface: 'bg-[#2b78c4]/15', border: 'border-[#2b78c4]/60', text: 'text-[#164a7d]', marker: 'bg-[#2b78c4]' },
    { surface: 'bg-[#6a4fb3]/15', border: 'border-[#6a4fb3]/60', text: 'text-[#3d2a70]', marker: 'bg-[#6a4fb3]' },
    { surface: 'bg-[#1f3a7a]/15', border: 'border-[#1f3a7a]/60', text: 'text-[#1f3a7a]', marker: 'bg-[#1f3a7a]' },
  ],
  special: [
    { surface: 'bg-[#0e9f6e]/15', border: 'border-[#0e9f6e]/60', text: 'text-[#065f46]', marker: 'bg-[#0e9f6e]' },
    { surface: 'bg-[#0f9fa8]/15', border: 'border-[#0f9fa8]/60', text: 'text-[#0b5a60]', marker: 'bg-[#0f9fa8]' },
    { surface: 'bg-[#3f9d4a]/15', border: 'border-[#3f9d4a]/60', text: 'text-[#1f5e2a]', marker: 'bg-[#3f9d4a]' },
  ],
}

export function dayPart(event: Pick<CalendarEvent, 'tipo_curso' | 'fecha_hora'>): DayPart {
  if (event.tipo_curso === 'CURSO_ESPECIAL') return 'special'
  const hour = Number(event.fecha_hora.slice(11, 13))
  return hour < 12 ? 'morning' : hour < 16 ? 'midday' : hour < 20 ? 'afternoon' : 'night'
}

/** Color de una clase: la familia por la hora y el tono por el curso (cursos seguidos, tonos distintos). */
export function eventColor(event: Pick<CalendarEvent, 'tipo_curso' | 'fecha_hora' | 'id_curso'>) {
  const family = shades[dayPart(event)]
  const id = Number(entityKey(event.id_curso)) || 0
  return family[Math.abs(id) % family.length]!
}

/** Dura más de un día (p. ej. un curso especial de sábado a domingo). */
export function isMultiDay(event: Pick<CalendarEvent, 'fecha_hora' | 'fecha_hora_fin'>) {
  return event.fecha_hora.slice(0, 10) !== event.fecha_hora_fin.slice(0, 10)
}


export function isCurrentInstructor(event: CalendarEvent, instructorId: number | null | undefined) {
  return instructorId !== null && instructorId !== undefined && event.id_instructor !== null && entityKey(event.id_instructor) === entityKey(instructorId)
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

/** Quién da la clase; si quien la tenía está de baja o desactivado, «Sin instructor». */
export function eventInstructor(event: Pick<CalendarEvent, 'instructor_nombre' | 'sin_instructor'>) {
  return event.sin_instructor ? 'Sin instructor' : event.instructor_nombre
}

export function eventRoom(event: CalendarEvent) {
  return event.sala_nombre ?? 'Sin sala'
}

export function dayEvents(events: CalendarEvent[], day: string) {
  return events.filter((event) => eventOverlapsDay(event, day))
}


// Preguntas de confirmación al apuntarse o decir «No puedo ir» (ticket R): evitan los toques sin
// querer y el apuntarse y desapuntarse sin pensar.
function weekdayOf(event: CalendarEvent) {
  return formatCalendarDate(event.fecha_hora.slice(0, 10), { weekday: 'long' })
}

function everyWeekday(event: CalendarEvent) {
  const weekday = weekdayOf(event)
  return `todos los ${weekday}${weekday.endsWith('s') ? '' : 's'}`
}

function dayOf(event: CalendarEvent) {
  return formatCalendarDate(event.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric' })
}

export function joinQuestion(event: CalendarEvent, scope: 'occurrence' | 'series' = 'occurrence') {
  const when = scope === 'series' ? everyWeekday(event) : dayOf(event)
  return `¿Te apuntas a ${event.curso_nombre}, ${when} a las ${formatTime(event.fecha_hora)}?`
}

export function leaveQuestion(event: CalendarEvent, scope: 'occurrence' | 'series' = 'occurrence') {
  return scope === 'series'
    ? `¿Dejas ${event.curso_nombre} de ${everyWeekday(event)} desde el ${dayOf(event)}?`
    : `¿Seguro que no vas a ${event.curso_nombre} el ${dayOf(event)}?`
}
