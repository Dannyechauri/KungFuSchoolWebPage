import type { CalendarEvent } from './calendarApi'
import { entityKey } from './calendarApi'
import { addDaysToKey, dateFromKey, formatCalendarDate, madridNowParts } from './calendarDate'
import { colorLegend, dayEvents, dayPart, dayPartColors, dayPartOrder, eventColor, eventRoom, eventTimeRangeForDay, isCurrentInstructor, isMultiDay } from './calendarDisplay'

// Piezas del calendario pensadas para el móvil (ticket B): tarjetas con tu estado o «Apuntarme»,
// la lista por días sin días vacíos y el mes con puntos y las clases del día debajo.

type CardActions = {
  instructorId?: number | null
  onOpen: (event: CalendarEvent) => void
  /** Si se pasa, las clases a las que no vas muestran «Apuntarme». */
  onJoin?: (event: CalendarEvent) => void
  /** Clave de la clase que se está apuntando, para desactivar su botón. */
  busyKey?: string | null
}

function dayHeading(day: string, todayKey: string) {
  const weekdayAndDay = formatCalendarDate(day, { weekday: 'long', day: 'numeric' })
  if (day === todayKey) return { strong: 'Hoy', rest: weekdayAndDay }
  if (day === addDaysToKey(todayKey, 1)) return { strong: 'Mañana', rest: weekdayAndDay }
  // A partir de otro año, el año se escribe en el encabezado («lunes, 4 ene 2027»).
  const year = day.slice(0, 4) === todayKey.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`
  return { strong: `${formatCalendarDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}${year}`, rest: '' }
}

export function MobileEventCard({ event, day, instructorId, onOpen, onJoin, busyKey }: CardActions & { event: CalendarEvent; day?: string }) {
  const key = entityKey(event.id_curso_agendado)
  const color = eventColor(event)
  const teaches = isCurrentInstructor(event, instructorId)
  const shownDay = day ?? event.fecha_hora.slice(0, 10)
  // Una clase que ya ha empezado no admite cambios de asistencia.
  const started = event.fecha_hora <= madridNowParts().dateTime
  const status = !event.activo ? <span className="rounded-full bg-line px-2.5 py-1 text-xs font-bold text-muted">Cancelada</span>
    : teaches ? <span className="rounded-full bg-ink/8 px-2.5 py-1 text-xs font-bold text-ink">Das clase</span>
      : event.mi_participacion ? <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-800">✓ Vas</span>
        : event.completo ? <span className="rounded-full bg-line px-2.5 py-1 text-xs font-bold text-muted">Completa</span>
          : started ? null
          : onJoin ? (
            <button className="min-h-9 rounded-full bg-red px-3 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={busyKey !== null && busyKey !== undefined} onClick={() => onJoin(event)} aria-label={`Apuntarme a ${event.curso_nombre}`}>
              {busyKey === key ? 'Apuntando…' : 'Apuntarme'}
            </button>
          ) : null
  return (
    <article className="relative flex items-center gap-3 overflow-hidden rounded-soft border border-line bg-paper py-2.5 pr-3 pl-4">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${color.marker} ${event.activo ? '' : 'opacity-40'}`} aria-hidden="true" />
      <button className="min-w-0 flex-1 text-left" type="button" onClick={() => onOpen(event)} aria-label={`Ver ${event.curso_nombre}, ${eventTimeRangeForDay(event, shownDay)}`}>
        <span className="block text-xs font-black text-muted tabular-nums">{eventTimeRangeForDay(event, shownDay)}</span>
        <strong className={`block truncate text-sm text-ink ${event.activo ? '' : 'line-through'}`}>{event.curso_nombre}</strong>
        <span className="block truncate text-xs text-muted">
          {eventRoom(event)}{teaches ? '' : ` · ${event.instructor_nombre}`}
          {event.activo && event.estado_instructor === 'PENDIENTE' ? ' · pendiente del instructor' : ''}
        </span>
      </button>
      {status ? <span className="shrink-0">{status}</span> : null}
    </article>
  )
}

/** Franja fina para un curso de varios días: sale en cada día que ocupa, encima de las clases. */
export function MultiDayBanner({ event, day, onOpen }: { event: CalendarEvent; day: string; onOpen: (event: CalendarEvent) => void }) {
  const color = eventColor(event)
  return (
    <button
      className={`flex min-h-9 w-full items-center gap-2 rounded-full border px-3 text-left text-xs font-bold ${color.surface} ${color.border} ${color.text} ${event.activo ? '' : 'line-through opacity-60'}`}
      type="button"
      onClick={() => onOpen(event)}
      aria-label={`Ver ${event.curso_nombre}, ${eventTimeRangeForDay(event, day)}`}
    >
      <span className={`size-2 shrink-0 rounded-full ${color.marker}`} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{event.curso_nombre}</span>
      <span className="shrink-0 font-semibold">{eventTimeRangeForDay(event, day)}</span>
      {event.mi_participacion ? <span className="shrink-0">✓</span> : null}
    </button>
  )
}

/** Leyenda de los colores en una línea. */
export function ColorLegend() {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-muted" aria-label="Colores del calendario">
      {colorLegend.map((item) => (
        <li key={item.part} className="flex items-center gap-1"><span className={`size-2 rounded-full ${item.marker}`} aria-hidden="true" />{item.label}</li>
      ))}
    </ul>
  )
}

/** Lista por días a partir de hoy, sin días vacíos. Los cursos de varios días salen en cada día que ocupan. */
export function MobileAgenda({ events, todayKey, hasMore, onMore, ...actions }: CardActions & {
  events: CalendarEvent[]
  todayKey: string
  hasMore: boolean
  onMore: () => void
}) {
  const single = events.filter((event) => !isMultiDay(event))
  const multi = events.filter(isMultiDay)
  const daySet = new Set(single.map((event) => event.fecha_hora.slice(0, 10)))
  const lastDay = [...daySet].sort().at(-1) ?? todayKey
  for (const event of multi) {
    // Cada día que ocupa, desde hoy y hasta el último día que ya muestra la lista.
    for (let day = event.fecha_hora.slice(0, 10); day <= event.fecha_hora_fin.slice(0, 10); day = addDaysToKey(day, 1)) {
      if (day >= todayKey && (day <= lastDay || !hasMore)) daySet.add(day)
    }
  }
  const days = [...daySet].sort()
  if (!days.length) {
    return (
      <div className="grid gap-2 rounded-soft border border-line bg-paper p-4">
        <p className="m-0 text-sm text-muted">No hay clases en estos días.</p>
        {hasMore ? <button className="w-fit text-sm font-bold text-red-dark" type="button" onClick={onMore}>Ver más adelante</button> : null}
      </div>
    )
  }
  return (
    <div className="grid gap-4" aria-label="Lista de clases por día">
      {days.map((day) => {
        const heading = dayHeading(day, todayKey)
        return (
          <section key={day} className="grid gap-2">
            <h2 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">
              <span className="text-red">{heading.strong}</span>{heading.rest ? ` · ${heading.rest}` : ''}
            </h2>
            {dayEvents(multi, day).map((event) => <MultiDayBanner key={entityKey(event.id_curso_agendado)} event={event} day={day} onOpen={actions.onOpen} />)}
            {single.filter((event) => event.fecha_hora.slice(0, 10) === day).map((event) => (
              <MobileEventCard key={entityKey(event.id_curso_agendado)} event={event} day={day} {...actions} />
            ))}
          </section>
        )
      })}
      {hasMore ? <button className="min-h-11 rounded-full border border-line bg-paper text-sm font-bold text-red-dark" type="button" onClick={onMore}>Ver más</button> : null}
    </div>
  )
}

const weekdayInitials = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Mes compacto: hoy marcado, puntos del color de cada curso, tus días en dorado y las clases del día debajo. */
export function MobileMonth({ events, monthKeys, monthIndex, todayKey, selectedDay, onSelectDay, ...actions }: CardActions & {
  events: CalendarEvent[]
  monthKeys: string[]
  monthIndex: number
  todayKey: string
  selectedDay: string
  onSelectDay: (day: string) => void
}) {
  // Solo las semanas que tocan el mes (5 o 6), para que quepa en una pantalla.
  const weeks = Array.from({ length: 6 }, (_, index) => monthKeys.slice(index * 7, index * 7 + 7))
    .filter((week) => week.some((day) => dateFromKey(day).getUTCMonth() === monthIndex))
  const selectedEvents = dayEvents(events, selectedDay).sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora))
  const heading = dayHeading(selectedDay, todayKey)
  return (
    <div className="grid gap-4">
      <div className="rounded-soft border border-line bg-paper p-2">
        <div className="grid grid-cols-7 text-center text-[0.68rem] font-black text-muted" aria-hidden="true">
          {weekdayInitials.map((initial) => <span key={initial} className="py-1">{initial}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {weeks.flat().map((day) => {
            const activities = dayEvents(events, day).filter((event) => event.activo)
            const outside = dateFromKey(day).getUTCMonth() !== monthIndex
            const mine = activities.some((event) => event.mi_participacion || isCurrentInstructor(event, actions.instructorId))
            const selected = day === selectedDay
            // Un punto por franja del día (mañana, mediodía, tarde, noche, especial), en ese orden.
            const parts = dayPartOrder.filter((part) => activities.some((event) => dayPart(event) === part))
            return (
              <button
                key={day}
                className={`grid aspect-square content-center justify-items-center gap-1 rounded-soft text-sm font-bold ${
                  selected ? 'bg-red text-white' : outside ? 'text-muted/50' : 'text-ink'
                } ${!selected && day === todayKey ? 'ring-2 ring-red ring-inset' : ''} ${!selected && mine ? 'ring-2 ring-gold ring-inset' : ''}`}
                type="button"
                aria-pressed={selected}
                aria-label={`${formatCalendarDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${activities.length ? `${activities.length} ${activities.length === 1 ? 'clase' : 'clases'}` : 'sin clases'}${mine ? ', vas a alguna' : ''}`}
                onClick={() => onSelectDay(day)}
              >
                {formatCalendarDate(day, { day: 'numeric' })}
                <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                  {parts.map((part) => <span key={part} className={`size-1.5 rounded-full ${dayPartColors[part].marker} ${selected ? 'ring-1 ring-white' : ''}`} />)}
                </span>
              </button>
            )
          })}
        </div>
        <div className="px-1 pt-2 pb-1"><ColorLegend /></div>
      </div>
      <section className="grid gap-2" aria-live="polite">
        <h2 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">
          <span className="text-red">{heading.strong}</span>{heading.rest ? ` · ${heading.rest}` : ''}
        </h2>
        {selectedEvents.length
          ? selectedEvents.map((event) => isMultiDay(event)
            ? <MultiDayBanner key={entityKey(event.id_curso_agendado)} event={event} day={selectedDay} onOpen={actions.onOpen} />
            : <MobileEventCard key={entityKey(event.id_curso_agendado)} event={event} day={selectedDay} {...actions} />)
          : <p className="m-0 text-sm text-muted">Sin clases este día.</p>}
      </section>
    </div>
  )
}
