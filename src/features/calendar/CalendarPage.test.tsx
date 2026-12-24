import { cleanup, within, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { features } from '../../config/features'
import { AuthContext, type AuthUser } from '../auth/authContext'
import { CalendarPage } from './CalendarPage'
import { addDaysToKey } from './calendarDate'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const noEventNotifications = { requests: [], responses: [] }

function weekEvent(from: string, id: number, name: string, hour: number, canModify: boolean) {
  const time = (value: number) => `${from}T${String(value).padStart(2, '0')}:00:00`
  return {
    id_curso_agendado: id, id_curso: id, id_instructor: 2, id_sala: null,
    fecha_hora: time(hour), fecha_hora_fin: time(hour + 1), activo: true, id_horario_recurrente: null,
    modificado_manualmente: false, estado_instructor: 'ACEPTADO', puede_modificar: canModify,
    curso_nombre: name, curso_tema: 'Técnica', curso_descripcion: null, tipo_curso: 'HABITUAL',
    instructor_nombre: 'Instructor 2', sala_nombre: null, limite_participantes: null, mostrar_asistentes: false,
    asistentes: null, completo: false, mi_participacion: null,
  }
}

function NavigationState() {
  const location = useLocation()
  return <output data-testid="navigation-state">{JSON.stringify(location.state)}</output>
}

function renderCalendar(role: AuthUser['role'], instructorId?: number, mode: 'calendar' | 'activities' = 'calendar') {
  const user: AuthUser = { authenticated: true, role, userId: 7, displayName: `Cuenta ${role}`, studentId: role === 'ADMIN' ? null : 7, instructorId }
  return render(
    <AuthContext.Provider value={{ user, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
      <MemoryRouter initialEntries={[mode === 'activities' ? '/actividades' : '/calendario']}>
        <Routes>
          <Route path="/calendario" element={<CalendarPage />} />
          <Route path="/actividades" element={<CalendarPage mode="activities" />} />
          <Route path="/calendario/gestionar" element={<NavigationState />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('CalendarPage', () => {
  it.each(['USER', 'ADMIN'] as const)('en el móvil abre en la semana, por días, y un toque abre el detalle (%s)', async (role) => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const from = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          weekEvent(from, 2, 'Sesión tardía', 20, false),
          { ...weekEvent(from, 1, 'Sesión temprana', 9, false), descripcion: 'Descripción móvil' },
          weekEvent(addDaysToKey(from, 3), 4, 'Sesión del jueves', 18, false),
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar(role)

    const cards = await screen.findAllByRole('button', { name: /^Ver Sesión/u }, { timeout: 3000 })
    expect(cards.map((card) => card.getAttribute('aria-label')?.split(',')[0])).toEqual(['Ver Sesión temprana', 'Ver Sesión tardía', 'Ver Sesión del jueves'])
    // Sin días vacíos: solo los dos días con clases.
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Programar una clase' }) !== null).toBe(role === 'ADMIN')
    expect(screen.queryByRole('button', { name: /Abrir actividad/u })).toBeNull()

    await user.click(cards[0]!)
    expect(screen.getByRole('dialog', { name: 'Sesión temprana' })).toBeTruthy()
    // En el móvil hay una sola forma de salir: «Atrás», abajo a la derecha.
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    vi.stubGlobal('innerWidth', 1024)
    fireEvent(window, new Event('resize'))
    expect(screen.queryByRole('button', { name: /^Ver Sesión temprana/u })).toBeNull()
  })

  it('en el móvil, el mes muestra las clases del día tocado debajo y «+» lleva a programar', async () => {
    vi.stubGlobal('innerWidth', 320)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10)
        return jsonResponse([weekEvent(addDaysToKey(from, 10), 1, 'Clase móvil', 18, true)])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('ADMIN')
    await user.click(await screen.findByRole('button', { name: 'Mes' }, { timeout: 3000 }))
    await user.click(await screen.findByRole('button', { name: /: 1 clase$/u }, { timeout: 3000 }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: /^Ver Clase móvil/u })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Programar una clase' }))
    expect(screen.getByTestId('navigation-state').textContent).toContain('returnTo')
  })

  it('«Apuntarme» desde la tarjeta: la primera vez en una serie pregunta; si ya la conoces, apunta a esa clase', async () => {
    vi.stubGlobal('innerWidth', 390)
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.endsWith('/participation') && init?.method === 'POST') return jsonResponse({ joined: [2], skipped: [] })
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          { ...weekEvent(day, 1, 'Serie nueva', 18, false), id_instructor: 9, id_horario_recurrente: 5, serie_conocida: false },
          { ...weekEvent(day, 2, 'Serie conocida', 19, false), id_instructor: 9, id_horario_recurrente: 6, serie_conocida: true },
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderCalendar('USER', undefined, 'activities')
    await user.click(await screen.findByRole('button', { name: 'Todas' }, { timeout: 3000 }))

    await user.click(await screen.findByRole('button', { name: 'Apuntarme a Serie nueva' }, { timeout: 3000 }))
    expect(screen.getByRole('dialog', { name: 'Serie nueva' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /^Todos los/u })).toBeTruthy()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Atrás' }))

    await user.click(screen.getByRole('button', { name: 'Apuntarme a Serie conocida' }))
    await user.click(screen.getByRole('button', { name: 'Sí, me apunto' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/calendar/events/2/participation', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ scope: 'occurrence', role: 'ALUMNO' }),
    })))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('abre el detalle que pide otra pantalla (p. ej. «Hoy») y «Atrás» vuelve a ella', async () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    const event = weekEvent('2093-03-11', 1, 'Clase desde Hoy', 18, false)
    const account: AuthUser = { authenticated: true, role: 'USER', userId: 7, displayName: 'Cuenta', studentId: 7 }
    render(
      <AuthContext.Provider value={{ user: account, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <MemoryRouter initialEntries={['/', { pathname: '/calendario', state: { openEvent: event, returnTo: '/' } }]} initialIndex={1}>
          <Routes>
            <Route path="/" element={<p>Pantalla Hoy</p>} />
            <Route path="/calendario" element={<CalendarPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    expect(await screen.findByRole('dialog', { name: 'Clase desde Hoy' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(await screen.findByText('Pantalla Hoy')).toBeTruthy()
  })

  it.each([['Semana', 'calendar'], ['Mes', 'calendar'], ['Todas', 'activities']] as const)('un clic abre la clase y su descripción se ve en el detalle (%s)', async (view, mode) => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10)
        const day = new Date(Date.parse(`${from}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
        const event = weekEvent(day, 1, 'Actividad con descripción', 18, false)
        return jsonResponse([{
          ...event,
          fecha_hora_fin: `${day}T18:15:00`,
          descripcion: 'Traer abanico\nY ropa cómoda',
          curso_descripcion: 'Trabajo de formas',
        }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER', undefined, mode)
    if (view !== 'Semana') {
      await user.click(await screen.findByRole('button', { name: view }, { timeout: 3000 }))
      await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), { timeout: 3000 })
    }

    // Un clic (o Enter) abre la clase, y su descripción se ve en el detalle (ticket B2).
    const card = await screen.findByRole('button', { name: /Actividad con descripción/u }, { timeout: 3000 })
    expect(card.getAttribute('aria-expanded')).toBeNull()
    await user.click(card)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Trabajo de formas')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: /Cerrar|Atrás/u }))
    expect(screen.queryByRole('dialog')).toBeNull()
    card.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('remarca los eventos del instructor actual y deja intactos los demás', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([2, 3].map((id_instructor, index) => ({
          id_curso_agendado: index + 1,
          id_curso: index + 1,
          id_instructor,
          id_sala: null,
          fecha_hora: `${from}T18:00:00`,
          fecha_hora_fin: `${from}T19:00:00`,
          activo: true,
          id_horario_recurrente: null,
          modificado_manualmente: false,
          curso_nombre: `Clase ${id_instructor}`,
          curso_tema: 'Técnica',
          curso_descripcion: null,
          tipo_curso: 'HABITUAL',
          instructor_nombre: `Instructor ${id_instructor}`,
          sala_nombre: null,
          limite_participantes: null,
          mostrar_asistentes: false,
          asistentes: null,
          completo: false,
          mi_participacion: null,
        })))
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    renderCalendar('INSTRUCTOR', 2)

    const assignedEvent = await screen.findByRole('button', { name: /Clase 2/u }, { timeout: 3000 })
    const otherEvent = screen.getByRole('button', { name: /Clase 3/u })
    expect(assignedEvent.className).toContain('ring-2')
    expect(otherEvent.className).not.toContain('ring-2')
  })

  it('muestra el aviso de cancelación hasta que la cuenta confirma que lo vio', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([{
        id_aviso: 12,
        id_curso_agendado: 28,
        curso_nombre: 'Curso especial',
        fecha_hora: '2095-10-16T18:00:00',
        fecha_hora_fin: '2095-10-16T19:00:00',
        sala_nombre: 'Sala Principal',
      }])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url === '/api/calendar/cancellation-notifications/12/acknowledge' && init?.method === 'POST') {
        return jsonResponse({ acknowledged: true })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderCalendar('USER')

    await screen.findByText('Curso especial')
    await user.click(screen.getByRole('button', { name: 'Confirmar que la vi' }))

    expect(screen.queryByRole('region', { name: 'Avisos de clases canceladas' })).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar/cancellation-notifications/12/acknowledge', expect.objectContaining({ method: 'POST' }))
  })

  it.each([['Aceptar', 'ACEPTADO'], ['Rechazar', 'RECHAZADO']] as const)('envía la respuesta «%s» del instructor y retira la solicitud', async (label, decision) => {
    const notifications = {
      requests: [{
        id_curso_agendado: 28, curso_nombre: 'Curso especial', fecha_hora: '2095-10-16T18:00:00',
        fecha_hora_fin: '2095-10-16T19:00:00', sala_nombre: 'Sala Principal', descripcion: null, organizador_nombre: 'Administración',
      }],
      responses: [],
    }
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(notifications)
      if (url === '/api/calendar/event-requests/28/respond' && init?.method === 'POST') {
        notifications.requests = []
        return jsonResponse({ id_curso_agendado: 28, decision })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderCalendar('INSTRUCTOR', 2)

    expect(await screen.findByText('Solicitud como instructor')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: label }))

    await waitFor(() => expect(screen.queryByText('Solicitud como instructor')).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar/event-requests/28/respond', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ decision }),
    }))
  })

  it('muestra al organizador la respuesta del instructor hasta que la confirma', async () => {
    const notifications = {
      requests: [],
      responses: [{
        id_aviso: 5, decision: 'RECHAZADO', curso_nombre: 'Curso especial', instructor_nombre: 'Chen Wei',
        fecha_hora: '2095-10-16T18:00:00', fecha_hora_fin: '2095-10-16T19:00:00', sala_nombre: null,
      }],
    }
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(notifications)
      if (url === '/api/calendar/event-notifications/5/acknowledge' && init?.method === 'POST') {
        notifications.responses = []
        return jsonResponse({ acknowledged: true })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderCalendar('ADMIN')

    expect(await screen.findByText('Actividad rechazada')).toBeTruthy()
    expect(screen.getByText(/Chen Wei ha rechazado la actividad y se ha eliminado/u)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirmar que lo vi' }))

    await waitFor(() => expect(screen.queryByText('Actividad rechazada')).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar/event-notifications/5/acknowledge', expect.objectContaining({ method: 'POST' }))
  })

  it('solo ofrece editar las sesiones que el usuario puede modificar', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([weekEvent(from, 1, 'Clase propia', 18, true), weekEvent(from, 2, 'Clase ajena', 20, false)])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('INSTRUCTOR', 2)

    await user.dblClick(await screen.findByRole('button', { name: /Clase propia/u }, { timeout: 3000 }))
    expect(screen.getByRole('button', { name: 'Editar clase' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))

    await user.dblClick(screen.getByRole('button', { name: /Clase ajena/u }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Editar clase' })).toBeNull()
  })

  it('muestra la descripción de la clase y la del curso sin tener que desplegarlas', async () => {
    const consoleError = vi.spyOn(console, 'error')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([{ ...weekEvent(from, 1, 'Clase con detalle', 18, false), descripcion: 'Traer ropa de entrenamiento', curso_descripcion: 'Formas básicas del estilo' }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER')

    await user.dblClick(await screen.findByRole('button', { name: /Clase con detalle/u }, { timeout: 3000 }))
    const dialog = await screen.findByRole('dialog', { name: 'Clase con detalle' })
    expect(dialog.textContent).toContain('Sobre esta clase')
    expect(dialog.textContent).toContain('Traer ropa de entrenamiento')
    expect(dialog.textContent).toContain('Sobre el curso')
    expect(dialog.textContent).toContain('Formas básicas del estilo')
    expect(screen.queryByRole('button', { name: 'Descripción' })).toBeNull()
    expect(dialog.textContent).not.toContain('Origen')
    expect(consoleError.mock.calls.filter(([message]) => String(message).includes('same key'))).toEqual([])
  })


  it('permite al administrador eliminar una actividad cancelada y a nadie más', async () => {
    let cancelledStillExists = true
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url === '/api/calendar/events/1' && init?.method === 'DELETE') {
        cancelledStillExists = false
        return jsonResponse({ id_curso_agendado: 1, deleted: true })
      }
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([
          ...(cancelledStillExists ? [{ ...weekEvent(from, 1, 'Clase cancelada', 18, true), activo: false }] : []),
          weekEvent(from, 2, 'Clase activa', 20, true),
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderCalendar('ADMIN')

    await user.dblClick(await screen.findByRole('button', { name: /Clase activa/u }, { timeout: 3000 }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Eliminar actividad' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))

    await user.dblClick(screen.getByRole('button', { name: /Clase cancelada/u }))
    await user.click(await screen.findByRole('button', { name: 'Eliminar actividad' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: /Clase cancelada/u })).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar/events/1', expect.objectContaining({ method: 'DELETE' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('no ofrece eliminar actividades canceladas a un instructor', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([{ ...weekEvent(from, 1, 'Clase cancelada', 18, true), activo: false }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('INSTRUCTOR', 2)

    await user.dblClick(await screen.findByRole('button', { name: /Clase cancelada/u }, { timeout: 3000 }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Eliminar actividad' })).toBeNull()
  })

  it('permite editar y restaurar una sesión cancelada propia', async () => {
    let active = false
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url === '/api/calendar/events/1/restore' && init?.method === 'POST') {
        active = true
        return jsonResponse({ activo: true })
      }
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')?.slice(0, 10) ?? '2026-10-26'
        return jsonResponse([{ ...weekEvent(from, 1, 'Clase cancelada', 18, true), activo: active }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderCalendar('INSTRUCTOR', 2)
    await user.dblClick(await screen.findByRole('button', { name: /Clase cancelada/u }, { timeout: 3000 }))
    expect(screen.getByRole('button', { name: 'Editar clase' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Recuperar clase' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Recuperar clase' })).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar/events/1/restore', expect.objectContaining({ method: 'POST' }))
  })

  it('en el ordenador, un hueco abre el panel de programar con su día y hora, y al guardar se actualiza', async () => {
    const posts: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/calendar/rooms') return jsonResponse([{ id_sala: 3, nombre: 'Sala Multiusos', activo: true }])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url === '/api/calendar/courses') return jsonResponse([{ id_curso: 1, nombre: 'Clase diaria', tema: 'Base', descripcion: null, tipo_curso: 'HABITUAL' }])
      if (url === '/api/calendar/instructors') return jsonResponse([{ id_instructor: 7, nombre: 'Marta Serra', activo: true }])
      if (url === '/api/calendar/events' && init?.method === 'POST') { posts.push(JSON.parse(String(init.body))); return jsonResponse({ id_curso_agendado: 99 }) }
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('ADMIN')

    const availableSlots = await screen.findAllByRole('button', { name: /Crear actividad el .* a las 18:30/u }, { timeout: 3000 })
    await user.click(availableSlots[0]!)
    const panel = await screen.findByRole('complementary', { name: 'Programar clase' })
    expect(screen.queryByTestId('navigation-state')).toBeNull()
    expect((within(panel).getByLabelText('Día') as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/u)
    expect((within(panel).getByLabelText('Hora de inicio') as HTMLInputElement).value).toBe('18:30')
    expect(within(panel).getByRole('switch')).toBeTruthy()
    // Vista previa en la semana: aparece con el curso y las horas, y se mueve al cambiarlas.
    expect(await screen.findByLabelText('Nueva clase: Clase diaria, 18:30–20:00')).toBeTruthy()
    const start = within(panel).getByLabelText('Hora de inicio')
    await user.clear(start)
    await user.type(start, '17:00')
    expect(await screen.findByLabelText('Nueva clase: Clase diaria, 17:00–20:00')).toBeTruthy()
    await user.click(within(panel).getByRole('button', { name: 'Programar clase' }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ courseId: 1, instructorId: 7, roomId: 3 })
    expect((await screen.findByRole('status')).textContent).toBe('Clase programada.')
    expect(screen.queryByRole('complementary', { name: 'Programar clase' })).toBeNull()
  })

  it('no ofrece huecos de creación a los alumnos', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([{ id_sala: 3, nombre: 'Sala Multiusos', activo: true }])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    renderCalendar('USER')

    await screen.findByRole('heading', { name: 'Semana' })
    expect(screen.queryByRole('button', { name: /Crear actividad el .* a las/u })).toBeNull()
  })

  it('Actividades: de serie, solo «Mis clases» (a las que vas o que das); «Todas» enseña el resto', async () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          { ...weekEvent(day, 1, 'Voy a esta', 18, false), mi_participacion: { rol: 'ALUMNO', serie: false } },
          { ...weekEvent(day, 2, 'La doy yo', 19, false), id_instructor: 7 },
          weekEvent(day, 3, 'De otros', 20, false),
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('INSTRUCTOR', 7, 'activities')
    expect(await screen.findByRole('heading', { name: 'Actividades' }, { timeout: 3000 })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Semana' })).toBeNull()
    const names = async () => (await screen.findAllByRole('button', { name: /^Ver /u }, { timeout: 3000 })).map((card) => card.getAttribute('aria-label')?.split(',')[0]).filter(Boolean)
    expect(screen.getByRole('button', { name: 'Mis clases' }).getAttribute('aria-pressed')).toBe('true')
    expect(await names()).toEqual(['Ver Voy a esta', 'Ver La doy yo'])
    await user.click(screen.getByRole('button', { name: 'Todas' }))
    expect(await names()).toEqual(['Ver Voy a esta', 'Ver La doy yo', 'Ver De otros'])
  })

  it('con apuntarse oculto (v1): el alumno ve todas las clases sin «Apuntarme» ni plazas; el instructor, «Mis clases» = las que da', async () => {
    features.participation = false
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          { ...weekEvent(day, 1, 'Voy a esta', 18, false), mi_participacion: { rol: 'ALUMNO', serie: false }, asistentes: { alumnos: 3, instructores: 0 } },
          { ...weekEvent(day, 2, 'La doy yo', 19, false), id_instructor: 7 },
          { ...weekEvent(day, 3, 'De otros', 20, false), asistentes: { alumnos: 1, instructores: 0 } },
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER', undefined, 'activities')
    const names = async () => (await screen.findAllByRole('button', { name: /^Ver /u }, { timeout: 3000 })).map((card) => card.getAttribute('aria-label')?.split(',')[0]).filter(Boolean)
    expect(await names()).toEqual(['Ver Voy a esta', 'Ver La doy yo', 'Ver De otros'])
    expect(screen.queryByRole('button', { name: 'Mis clases' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Apuntarme/u })).toBeNull()
    expect(screen.queryByText('✓ Vas')).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Ver De otros/u }))
    const detail = screen.getByRole('dialog', { name: 'De otros' })
    expect(detail.textContent).not.toContain('Plazas')
    expect(within(detail).queryByRole('button', { name: 'Apuntarme' })).toBeNull()

    cleanup()
    renderCalendar('INSTRUCTOR', 7, 'activities')
    expect((await screen.findByRole('button', { name: 'Mis clases' }, { timeout: 3000 })).getAttribute('aria-pressed')).toBe('true')
    expect(await names()).toEqual(['Ver La doy yo'])
  })

  it('una clase restringida (visibilidad del curso) sale con título y hora, sin instructor ni sala, y no abre detalle', async () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          { ...weekEvent(day, 1, 'Clase abierta', 18, false), sala_nombre: 'Sala Tatami' },
          { ...weekEvent(day, 2, 'Clase reservada', 19, false), restringida: true, instructor_nombre: null, id_instructor: null, curso_tema: null, sala_nombre: null },
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER')

    const reserved = await screen.findByRole('button', { name: /^Ver Clase reservada/u }, { timeout: 3000 })
    const reservedCard = reserved.closest('article')!
    expect(reservedCard.textContent).toContain('Clase reservada')
    expect(reservedCard.textContent).toContain('19:00')
    expect(reservedCard.textContent).not.toMatch(/Instructor|null|Sin sala|Apuntarme/u)
    expect(screen.getByRole('button', { name: /^Ver Clase abierta/u }).closest('article')!.textContent).toContain('Instructor 2')

    await user.click(reserved)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Ver Clase abierta/u }))
    expect(screen.getByRole('dialog', { name: 'Clase abierta' })).toBeTruthy()
  })

  it('una clase cuyo instructor está de baja sale «Sin instructor» en la tarjeta y en el detalle', async () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (/\/api\/calendar\/events\/\d+\/participants$/u.test(url)) return jsonResponse([])
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([{ ...weekEvent(day, 1, 'Clase huérfana', 18, false), instructor_nombre: null, sin_instructor: true }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER')
    const card = await screen.findByRole('button', { name: /^Ver Clase huérfana/u }, { timeout: 3000 })
    expect(card.closest('article')!.textContent).toContain('Sin instructor')
    expect(card.closest('article')!.textContent).not.toContain('null')
    await user.click(card)
    expect(within(screen.getByRole('dialog', { name: 'Clase huérfana' })).getByText('Sin instructor')).toBeTruthy()
  })

  it('una actividad de varios días se dibuja en las horas de cada día, con el título en cada parte', async () => {
    vi.stubGlobal('innerWidth', 1280)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const from = new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10)
        const saturday = addDaysToKey(from, 5)
        const sunday = addDaysToKey(from, 6)
        return jsonResponse([{ ...weekEvent(saturday, 1, 'Retiro', 10, false), fecha_hora_fin: `${sunday}T14:00:00`, tipo_curso: 'CURSO_ESPECIAL' }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    renderCalendar('USER')
    const parts = await screen.findAllByRole('button', { name: /^Retiro/u }, { timeout: 3000 })
    expect(parts).toHaveLength(2)
    expect(parts[0]!.textContent).toContain('10:00 →')
    expect(parts[1]!.textContent).toContain('→ 14:00')
  })

  it('«Hoy» sale al alejarse de la semana actual y vuelve a ella', async () => {
    vi.stubGlobal('innerWidth', 1280)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) return jsonResponse([])
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('USER')
    const next = await screen.findByRole('button', { name: 'Semana siguiente' }, { timeout: 3000 })
    expect(screen.queryByRole('button', { name: 'Hoy' })).toBeNull()
    await user.click(next)
    await user.click(next)
    await user.click(screen.getByRole('button', { name: 'Hoy' }))
    expect(screen.queryByRole('button', { name: 'Hoy' })).toBeNull()
  })

  it('Actividades en el ordenador: la fecha a la izquierda y la hora junto al nombre', async () => {
    vi.stubGlobal('innerWidth', 1280)
    let shownDay = ''
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        shownDay = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([{ ...weekEvent(shownDay, 1, 'Voy a esta', 18, false), mi_participacion: { rol: 'ALUMNO', serie: false } }])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    renderCalendar('USER', undefined, 'activities')
    const card = await screen.findByRole('button', { name: /^Voy a esta/u }, { timeout: 3000 })
    const row = card.closest('li')!
    const date = row.querySelector('time')!
    expect(row.firstElementChild).toBe(date)
    expect(date.textContent).toContain(String(Number(shownDay.slice(8, 10))))
    expect(card.textContent).toContain('18:00–19:00')
  })

  it('Actividades: buscador y filtros por instructor y tipo', async () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/calendar/rooms') return jsonResponse([])
      if (url === '/api/calendar/cancellation-notifications') return jsonResponse([])
      if (url === '/api/calendar/event-notifications') return jsonResponse(noEventNotifications)
      if (url.startsWith('/api/calendar/events?')) {
        const day = addDaysToKey(new URL(url, 'http://localhost').searchParams.get('from')!.slice(0, 10), 1)
        return jsonResponse([
          { ...weekEvent(day, 1, 'Clase diaria', 18, false), instructor_nombre: 'Marta Serra', id_instructor: 5 },
          { ...weekEvent(day, 2, 'Taller de abanico', 19, false), instructor_nombre: 'Chen Wei', id_instructor: 6, tipo_curso: 'CURSO_ESPECIAL' },
          { ...weekEvent(day, 3, 'Taiji para todos', 20, false), instructor_nombre: 'Chen Wei', id_instructor: 6 },
        ])
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    const user = userEvent.setup()
    renderCalendar('ADMIN', undefined, 'activities')
    const names = async () => (await screen.findAllByRole('button', { name: /^Ver /u }, { timeout: 3000 })).map((card) => card.getAttribute('aria-label')?.split(',')[0]).filter(Boolean)
    // El admin no tiene «Mis clases»: ve todas.
    expect(screen.queryByRole('button', { name: 'Mis clases' })).toBeNull()
    expect(await names()).toHaveLength(3)
    await user.selectOptions(screen.getByLabelText('Instructor'), '6')
    expect(await names()).toEqual(['Ver Taller de abanico', 'Ver Taiji para todos'])
    await user.selectOptions(screen.getByLabelText('Tipo'), 'CURSO_ESPECIAL')
    expect(await names()).toEqual(['Ver Taller de abanico'])
    await user.selectOptions(screen.getByLabelText('Tipo'), '')
    await user.selectOptions(screen.getByLabelText('Instructor'), '')
    await user.type(screen.getByLabelText('Buscar actividad'), 'taiji')
    expect(await names()).toEqual(['Ver Taiji para todos'])
  })
})