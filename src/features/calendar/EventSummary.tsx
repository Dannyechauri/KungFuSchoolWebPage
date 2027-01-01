import { Markdown } from '../../components/Markdown'
import { features } from '../../config/features'
import { useAuth } from '../auth/useAuth'
import { canManageCalendar, hasOwnProfile } from '../auth/permissions'
import type { CalendarEvent } from './calendarApi'
import { formatCalendarDate } from './calendarDate'
import { eventInstructor, eventRoom, isCurrentInstructor } from './calendarDisplay'
import { EventParticipation } from './EventParticipation'

/**
 * Lo que se ve de una clase en su detalle: avisos, sala e instructor, si se repite, descripciones y
 * el bloque para apuntarse. Lo usan el calendario (ventana, columna o pantalla completa) y «Hoy»
 * en el ordenador (panel a la derecha).
 */
export function EventSummary({ event, now, onChanged }: { event: CalendarEvent; now: string; onChanged: () => void }) {
  const { user } = useAuth()
  const canManage = canManageCalendar(user?.role)
  return (
    <>
      {!event.activo ? <p className="m-0 rounded-soft bg-line p-3 font-bold text-muted">Esta clase está cancelada.</p> : null}
      {event.activo && event.estado_instructor === 'PENDIENTE' ? <p className="m-0 rounded-soft bg-gold/20 p-3 font-bold text-ink">Pendiente de que el instructor la acepte.</p> : null}
      {/* Lo principal destacado (sala e instructor) y, debajo y más discreto, cuándo se repite. */}
      <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-soft border border-line bg-line">
        <div className="bg-paper p-3"><dt className="text-xs font-bold uppercase tracking-wide text-muted">Sala</dt><dd className="m-0 mt-1 text-base font-bold text-ink">{eventRoom(event)}</dd></div>
        <div className="bg-paper p-3"><dt className="text-xs font-bold uppercase tracking-wide text-muted">Instructor</dt><dd className="m-0 mt-1 text-base font-bold text-ink">{isCurrentInstructor(event, user?.instructorId) ? 'Tú' : eventInstructor(event)}</dd></div>
      </dl>
      <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        <span aria-hidden="true">↻</span>
        {event.id_horario_recurrente ? `Se repite cada ${formatCalendarDate(event.fecha_hora.slice(0, 10), { weekday: 'long' })}` : event.tipo_curso === 'HABITUAL' ? 'Clase suelta, no se repite' : 'Curso especial'}
        {canManage && event.modificado_manualmente ? <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-bold text-ink">Cambiada</span> : null}
      </p>
      {event.descripcion ? <section><h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Sobre esta clase</h3><Markdown className="mt-1" text={event.descripcion} /></section> : null}
      {event.curso_descripcion || event.curso_tema ? (
        <section>
          <h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-muted">Sobre el curso</h3>
          <Markdown className="mt-1" text={event.curso_descripcion || event.curso_tema || ''} />
        </section>
      ) : null}
      {features.participation ? <EventParticipation
        key={`participation-${String(event.id_curso_agendado)}`}
        event={event}
        canParticipate={hasOwnProfile(user?.role)}
        canChooseInstructorRole={user?.role === 'INSTRUCTOR'}
        isTitular={isCurrentInstructor(event, user?.instructorId)}
        canSeeParticipants={canManage}
        hasStarted={event.fecha_hora <= now}
        onChanged={onChanged}
      /> : null}
    </>
  )
}
