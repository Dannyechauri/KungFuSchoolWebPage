import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ScheduleForm } from './ScheduleForm'

afterEach(cleanup)

describe('ScheduleForm', () => {
  it('precarga la fecha y la hora seleccionadas y propone una sesión de 90 minutos', () => {
    render(
      <ScheduleForm
        target={{ kind: 'event-create', date: '2026-10-24', startTime: '19:00' }}
        courses={[{ id_curso: 1, nombre: 'Taller de Shuai Jiao', tema: 'Especialización', descripcion: null, tipo_curso: 'CURSO_ESPECIAL' }]}
        instructors={[{ id_instructor: 2, nombre: 'Chen Wei', activo: true }]}
        rooms={[{ id_sala: 3, nombre: 'Sala Multiusos', activo: true }]}
        saving={false}
        error={null}
        onCancel={vi.fn()}
        onSubmitEvent={vi.fn()}
        onSubmitRule={vi.fn()}
      />,
    )

    expect((screen.getByLabelText('Día') as HTMLInputElement).value).toBe('2026-10-24')
    expect((screen.getByLabelText('Hora de inicio') as HTMLInputElement).value).toBe('19:00')
    expect((screen.getByLabelText('Hora de fin') as HTMLInputElement).value).toBe('20:30')
  })

  it('crea cada sesión puntual dentro de una sola fecha', async () => {
    const onSubmitEvent = vi.fn()
    const user = userEvent.setup()

    render(
      <ScheduleForm
        target={{ kind: 'event-create', date: '2026-10-24' }}
        courses={[{ id_curso: 1, nombre: 'Taller de Shuai Jiao', tema: 'Especialización', descripcion: null, tipo_curso: 'CURSO_ESPECIAL' }]}
        instructors={[{ id_instructor: 2, nombre: 'Chen Wei', activo: true }]}
        rooms={[{ id_sala: 3, nombre: 'Sala Multiusos', activo: true }]}
        saving={false}
        error={null}
        onCancel={vi.fn()}
        onSubmitEvent={onSubmitEvent}
        onSubmitRule={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Día')).toBeTruthy()
    expect(screen.queryByLabelText('Fecha de fin')).toBeNull()
    await user.type(screen.getByLabelText('Descripción'), 'Traer protecciones.')
    await user.clear(screen.getByLabelText('Hora de inicio'))
    await user.type(screen.getByLabelText('Hora de inicio'), '10:00')
    await user.clear(screen.getByLabelText('Hora de fin'))
    await user.type(screen.getByLabelText('Hora de fin'), '13:00')
    await user.click(screen.getByRole('button', { name: 'Programar clase' }))

    expect(onSubmitEvent).toHaveBeenCalledWith(null, {
      courseId: 1,
      instructorId: 2,
      roomId: 3,
      startAt: '2026-10-24T10:00:00',
      endAt: '2026-10-24T13:00:00',
      description: 'Traer protecciones.',
    })
    expect(screen.queryByLabelText('Límite de plazas de alumno')).toBeNull()
  })

  it('permite al administrador fijar el aforo y enseñar cuántos asisten, que de base está oculto', async () => {
    const onSubmitRule = vi.fn()
    const user = userEvent.setup()

    render(
      <ScheduleForm
        target={{ kind: 'rule-create', date: '2026-10-24' }}
        courses={[{ id_curso: 1, nombre: 'Wushu infantil', tema: 'Base', descripcion: null, tipo_curso: 'HABITUAL' }]}
        instructors={[{ id_instructor: 2, nombre: 'Chen Wei', activo: true }]}
        rooms={[{ id_sala: 3, nombre: 'Sala Multiusos', activo: true }]}
        saving={false}
        error={null}
        canEditParticipation
        onCancel={vi.fn()}
        onSubmitEvent={vi.fn()}
        onSubmitRule={onSubmitRule}
      />,
    )

    // El día de la fecha de partida (24-oct-2026, sábado) ya viene marcado; se añade el martes.
    expect((screen.getByLabelText('Sábado') as HTMLInputElement).checked).toBe(true)
    await user.click(screen.getByText('Martes'))
    const limit = screen.getByLabelText('Límite de plazas de alumno')
    expect((limit as HTMLInputElement).disabled).toBe(true)
    await user.click(screen.getByLabelText('Sin límite de participantes'))
    await user.type(limit, '12')
    expect((screen.getByLabelText('Mostrar a los alumnos cuántos asisten') as HTMLInputElement).checked).toBe(false)
    await user.click(screen.getByLabelText('Mostrar a los alumnos cuántos asisten'))
    await user.click(screen.getByRole('button', { name: 'Programar horario' }))

    expect(onSubmitRule).toHaveBeenCalledWith(null, expect.objectContaining({
      weekdays: [2, 6],
      participantLimit: 12,
      showAttendeeCount: true,
    }))
  })
})
