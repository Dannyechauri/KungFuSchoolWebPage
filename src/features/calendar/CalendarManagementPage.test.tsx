import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthUser } from '../auth/authContext'
import type { CalendarEvent } from './calendarApi'
import { CalendarManagementPage } from './CalendarManagementPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// La sesión usa el segundo curso, instructor y sala de cada lista: si el formulario
// se montara antes de tener las listas, el navegador dejaría seleccionados los primeros.
const event: CalendarEvent = {
  id_curso_agendado: 40,
  id_curso: 2,
  id_instructor: 5,
  id_sala: 6,
  fecha_hora: '2093-03-03T18:00:00',
  fecha_hora_fin: '2093-03-03T19:00:00',
  activo: true,
  id_horario_recurrente: null,
  modificado_manualmente: false,
  estado_instructor: 'ACEPTADO',
  puede_modificar: true,
  curso_nombre: 'Taichi',
  curso_tema: 'Base',
  curso_descripcion: null,
  tipo_curso: 'CURSO_ESPECIAL',
  instructor_nombre: 'Li Na',
  sala_nombre: 'Sala Pequeña',
  limite_participantes: null,
  mostrar_asistentes: true,
  asistentes: { alumnos: 0, instructores: 0 },
  completo: false,
  mi_participacion: null,
}

function mockSlowApi() {
  const body = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') return body({})
    await new Promise((resolve) => setTimeout(resolve, 30))
    if (url === '/api/calendar/courses') return body([
      { id_curso: 1, nombre: 'Wushu infantil', tema: 'Base', descripcion: null, tipo_curso: 'HABITUAL' },
      { id_curso: 2, nombre: 'Taichi', tema: 'Base', descripcion: null, tipo_curso: 'CURSO_ESPECIAL' },
    ])
    if (url === '/api/calendar/instructors') return body([
      { id_instructor: 4, nombre: 'Chen Wei', activo: true },
      { id_instructor: 5, nombre: 'Li Na', activo: true },
    ])
    if (url === '/api/calendar/rooms') return body([
      { id_sala: 3, nombre: 'Sala Multiusos', activo: true },
      { id_sala: 6, nombre: 'Sala Pequeña', activo: true },
    ])
    return body([])
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const admin: AuthUser = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Admin' }

describe('CalendarManagementPage', () => {
  it('al editar una sesión desde el calendario conserva su curso, instructor y sala', async () => {
    const fetchMock = mockSlowApi()
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={[{ pathname: '/calendario/gestion', state: { editEvent: event, returnTo: '/calendario' } }]}>
        <AuthContext.Provider value={{ user: admin, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
          <Routes>
            <Route path="/calendario/gestion" element={<CalendarManagementPage />} />
            <Route path="/calendario" element={<p>Calendario</p>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    const endTime = await screen.findByLabelText('Hora de fin')
    await user.clear(endTime)
    await user.type(endTime, '19:30')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true))
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ courseId: 2, instructorId: 5, roomId: 6, endAt: '2093-03-03T19:30:00' })
  })
})
