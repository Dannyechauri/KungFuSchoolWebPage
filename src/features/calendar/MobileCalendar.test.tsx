import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from './calendarApi'
import { dayPart } from './calendarDisplay'
import { MobileAgenda } from './MobileCalendar'

afterEach(cleanup)

function event(id: number, name: string, start: string, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id_curso_agendado: id, id_curso: id, id_instructor: 2, id_sala: null,
    fecha_hora: start, fecha_hora_fin: start.replace(/T\d\d/u, 'T23'), activo: true, id_horario_recurrente: null,
    modificado_manualmente: false, estado_instructor: 'ACEPTADO', puede_modificar: false,
    curso_nombre: name, curso_tema: 'Técnica', curso_descripcion: null, tipo_curso: 'HABITUAL',
    instructor_nombre: 'Instructor 2', sala_nombre: null, limite_participantes: null, mostrar_asistentes: false,
    asistentes: null, completo: false, mi_participacion: null,
    ...extra,
  } as CalendarEvent
}

describe('MobileAgenda', () => {
  it('muestra el estado de cada clase y solo ofrece «Apuntarme» si se puede', async () => {
    const onJoin = vi.fn()
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(
      <MobileAgenda
        todayKey="2093-03-10"
        hasMore={false}
        onMore={vi.fn()}
        onOpen={onOpen}
        onJoin={onJoin}
        instructorId={2}
        events={[
          event(1, 'Libre', '2093-03-11T18:00:00', { id_instructor: 9 }),
          event(2, 'Ya voy', '2093-03-11T19:00:00', { id_instructor: 9, mi_participacion: { rol: 'ALUMNO', serie: false } }),
          event(3, 'La doy yo', '2093-03-11T20:00:00'),
          event(4, 'Llena', '2093-03-11T21:00:00', { id_instructor: 9, completo: true }),
          event(5, 'Cancelada', '2093-03-11T22:00:00', { id_instructor: 9, activo: false }),
          event(6, 'Empezada', '2020-01-01T10:00:00', { id_instructor: 9 }),
        ]}
      />,
    )

    expect(screen.getAllByRole('button', { name: /^Apuntarme a/u })).toHaveLength(1)
    expect(screen.getByText('✓ Vas')).toBeTruthy()
    expect(screen.getByText('Das clase')).toBeTruthy()
    expect(screen.getByText('Completa')).toBeTruthy()
    expect(screen.getAllByText('Cancelada').length).toBeGreaterThan(0)

    // Antes de apuntar, pregunta; «Cancelar» no apunta.
    await user.click(screen.getByRole('button', { name: 'Apuntarme a Libre' }))
    expect(screen.getByText('¿Te apuntas a Libre, miércoles 11 a las 18:00?')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onJoin).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Apuntarme a Libre' }))
    await user.click(screen.getByRole('button', { name: 'Sí, me apunto' }))
    expect(onJoin).toHaveBeenCalledWith(expect.objectContaining({ curso_nombre: 'Libre' }))
    await user.click(screen.getByRole('button', { name: /^Ver Ya voy/u }))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ curso_nombre: 'Ya voy' }))
  })

  it('pone «Hoy» y «Mañana» y escribe el año en los días de otro año', () => {
    render(
      <MobileAgenda
        todayKey="2093-12-30"
        hasMore={false}
        onMore={vi.fn()}
        onOpen={vi.fn()}
        events={[
          event(1, 'Hoy', '2093-12-30T18:00:00'),
          event(2, 'Mañana', '2093-12-31T18:00:00'),
          event(3, 'Año nuevo', '2094-01-04T18:00:00'),
        ]}
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings[0]).toMatch(/^Hoy · /u)
    expect(headings[1]).toMatch(/^Mañana · /u)
    expect(headings[2]).toMatch(/2094$/u)
  })

  it('pone un curso de varios días como una tarjeta más, arriba de cada día que ocupa', () => {
    render(
      <MobileAgenda
        todayKey="2093-03-10"
        hasMore={false}
        onMore={vi.fn()}
        onOpen={vi.fn()}
        events={[
          event(1, 'Clase del viernes', '2093-03-13T18:00:00'),
          event(2, 'Seminario', '2093-03-14T10:00:00', { tipo_curso: 'CURSO_ESPECIAL', fecha_hora_fin: '2093-03-15T14:00:00' }),
        ]}
      />,
    )
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Ver Seminario, Desde 10:00' }).textContent).toContain('Día 1 de 2')
    expect(screen.getByRole('button', { name: 'Ver Seminario, Hasta 14:00' }).textContent).toContain('Día 2 de 2')
  })
})

describe('dayPart', () => {
  it('colorea por la luz del día y los cursos especiales aparte', () => {
    const at = (hour: string, tipo_curso: CalendarEvent['tipo_curso'] = 'HABITUAL') => dayPart({ fecha_hora: `2093-03-10T${hour}:00:00`, tipo_curso })
    expect([at('07'), at('11'), at('12'), at('15'), at('16'), at('19'), at('20'), at('22'), at('18', 'CURSO_ESPECIAL')])
      .toEqual(['morning', 'morning', 'midday', 'midday', 'afternoon', 'afternoon', 'night', 'night', 'special'])
  })
})
