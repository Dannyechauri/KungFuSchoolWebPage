import type { CalendarEvent } from './calendarApi'

export type CalendarView = 'month' | 'week' | 'upcoming'

export type CalendarPageState = {
  view: CalendarView
  monthDate: string
  weekDate: string
  roomId: string | null
}

export type CalendarNavigationState = {
  returnTo?: string
  calendarState?: CalendarPageState
  editEvent?: CalendarEvent
  createEventAt?: string
  /** Abre directamente el detalle de esta clase (p. ej. desde «Hoy»); «Atrás» vuelve a la pantalla anterior. */
  openEvent?: CalendarEvent
}
