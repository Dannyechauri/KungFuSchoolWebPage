import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { features } from '../config/features'
import { AuthContext, type AuthUser } from '../features/auth/authContext'
import type { CalendarEvent } from '../features/calendar/calendarApi'
import { TodayPage } from './TodayPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })

function inDays(days: number, hour: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, 0, 0, 0)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:00:00`
}

function event(id: number, days: number, overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id_curso_agendado: id, id_curso: 1, id_instructor: 7, id_sala: 1,
    fecha_hora: inDays(days, 23), fecha_hora_fin: inDays(days, 23).replace('T23:00', 'T23:59'),
    activo: true, id_horario_recurrente: 3, modificado_manualmente: false, estado_instructor: 'ACEPTADO', puede_modificar: false,
    curso_nombre: `Clase ${id}`, curso_tema: 'Base', curso_descripcion: null, tipo_curso: 'HABITUAL',
    instructor_nombre: 'Marta Serra', sala_nombre: 'Sala principal', limite_participantes: null, mostrar_asistentes: true,
    asistentes: { alumnos: 4, instructores: 1 }, completo: false, mi_participacion: null, serie_conocida: false,
    ...overrides,
  }
}

function mockApi(events: CalendarEvent[], extra: { requests?: unknown[] } = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST' || init?.method === 'DELETE') return json({ joined: [], skipped: [] })
    if (url.startsWith('/api/calendar/events?')) return json(events)
    if (url === '/api/calendar/event-notifications') return json({ requests: extra.requests ?? [], responses: [] })
    return json([])
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderToday(user: AuthUser) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <TodayPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

const student: AuthUser = { authenticated: true, role: 'USER', userId: 10, displayName: 'Marc Soler', studentId: 10 }
const instructor: AuthUser = { authenticated: true, role: 'INSTRUCTOR', userId: 20, displayName: 'Marta Serra', studentId: 20, instructorId: 7 }
const admin: AuthUser = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Georgina Vidal', studentId: null }

describe('TodayPage', () => {
  it('muestra los cumpleaños arriba del todo y se pueden cerrar', async () => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/me/birthdays/today') return json([{ id: 3, name: 'Laia Puig' }])
      if (url === '/api/calendar/event-notifications') return json({ requests: [], responses: [] })
      return json([])
    }))
    const user = userEvent.setup()
    renderToday(student)
    const card = (await screen.findByText('Laia Puig')).closest('article')!
    expect(card.compareDocumentPosition(screen.getByRole('heading', { name: 'Hola, Marc' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cerrar aviso de cumpleaños' }))
    expect(screen.queryByText('Laia Puig')).toBeNull()
    cleanup()
    renderToday(student)
    await screen.findByRole('heading', { name: 'Hola, Marc' })
    await waitFor(() => expect(screen.queryByText('Laia Puig')).toBeNull())
  })

  it('une las sesiones de un curso especial en días seguidos en una sola franja; los de un día van con las clases', async () => {
    const special = { tipo_curso: 'CURSO_ESPECIAL' as const, id_horario_recurrente: null }
    mockApi([
      event(1, 1),
      event(2, 3, { ...special, id_curso: 50, curso_nombre: 'Seminario' }),
      event(3, 4, { ...special, id_curso: 50, curso_nombre: 'Seminario' }),
      event(4, 2, { ...special, id_curso: 60, curso_nombre: 'Taller de una tarde' }),
    ])
    renderToday(student)
    expect(await screen.findAllByRole('button', { name: 'Ver Seminario' })).toHaveLength(1)
    expect(screen.getByText(/^Curso especial · /u)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ver Taller de una tarde' }).closest('li')?.className).toContain('rounded-soft')
  })

  it('si lo próximo es un curso especial, la tarjeta grande lo dice', async () => {
    mockApi([event(1, 1, { tipo_curso: 'CURSO_ESPECIAL', id_curso: 70, curso_nombre: 'Taller de espada', mi_participacion: { rol: 'ALUMNO', serie: false } }), event(2, 2)])
    renderToday(student)
    expect(await screen.findByText(/Tu curso especial · mañana/u)).toBeTruthy()
  })

  it('saluda y muestra la próxima clase a la que vas, con «No puedo ir»', async () => {
    mockApi([event(1, 0), event(2, 1, { mi_participacion: { rol: 'ALUMNO', serie: false } })])
    renderToday(student)
    expect(await screen.findByRole('heading', { name: 'Hola, Marc' })).toBeTruthy()
    expect(await screen.findByText(/Tu próxima clase · mañana/u)).toBeTruthy()
    expect(screen.getByText('Clase 2')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'No puedo ir' })).toBeTruthy()
  })

  it('si lo próximo a lo que vas es un curso especial de varios días, lo destaca antes que la clase más cercana', async () => {
    const special = { tipo_curso: 'CURSO_ESPECIAL' as const, id_horario_recurrente: null, curso_nombre: 'Taller de sable', id_curso: 9 }
    mockApi([
      event(1, 1, { id_instructor: 3, curso_nombre: 'Clase de otra' }),
      event(2, 2, { ...special, id_instructor: 3, mi_participacion: { rol: 'ALUMNO', serie: false } }),
      event(3, 3, { ...special, id_instructor: 3 }),
    ])
    const user = userEvent.setup()
    renderToday(instructor)
    expect(await screen.findByText(/Tu curso especial/u)).toBeTruthy()
    expect(screen.getByText('Clase de otra').closest('li')).toBeTruthy()
    // Lo da otra persona: puede ver su detalle, pero no se le ofrece editarlo.
    await user.click(screen.getByRole('button', { name: 'Ver Clase de otra' }))
    expect(screen.getByRole('heading', { name: 'Clase de otra' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Editar en el calendario' })).toBeNull()
  })

  it('no destaca ni ofrece apuntarse a una clase que no puede ver completa', async () => {
    const hidden = { restringida: true, instructor_nombre: null, id_instructor: null, sala_nombre: null, asistentes: null } as unknown as Partial<CalendarEvent>
    mockApi([event(1, 1, { ...hidden, curso_nombre: 'Clase reservada' }), event(2, 2, { curso_nombre: 'Clase abierta' })])
    renderToday(student)
    expect((await screen.findByRole('button', { name: 'Ver Clase abierta' })).closest('li')).toBeNull()
    // La reservada sigue en la lista, para saber que ese horario está ocupado.
    expect(screen.getByText('Clase reservada').closest('li')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Apuntarme/u })).toHaveLength(1)
    cleanup()

    mockApi([event(1, 1, { ...hidden, curso_nombre: 'Clase reservada' })])
    renderToday(student)
    expect(await screen.findByText('Clase reservada')).toBeTruthy()
    expect(screen.queryByText(/No hay clases en los próximos/u)).toBeNull()
    expect(screen.queryByRole('button', { name: /Apuntarme/u })).toBeNull()
  })

  it('con apuntarse oculto (v1) solo se ven las clases: sin «Apuntarme», «No puedo ir», plazas ni contadores', async () => {
    features.participation = false
    mockApi([event(1, 0), event(2, 1, { mi_participacion: { rol: 'ALUMNO', serie: false } })])
    renderToday(student)
    expect(await screen.findByText(/Próxima clase · hoy/u)).toBeTruthy()
    expect(screen.getByText('Clase 1')).toBeTruthy()
    expect(screen.getByText('Clase 2')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Apuntarme' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'No puedo ir' })).toBeNull()
    expect(screen.queryByText(/apuntados/u)).toBeNull()
    expect(screen.queryByText(/Vas/u)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Ver Clase 1' }))
    const panel = screen.getByRole('dialog', { name: 'Clase 1' })
    expect(panel.textContent).toContain('Sala principal')
    expect(panel.textContent).not.toContain('Plazas')
    expect(screen.queryByRole('button', { name: 'Apuntarme' })).toBeNull()

    cleanup()
    mockApi([event(3, 0, { id_instructor: 7 })])
    renderToday(instructor)
    expect(await screen.findByText(/Das clase/u)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ver quién viene' })).toBeNull()

    cleanup()
    mockApi([event(4, 0)])
    renderToday(admin)
    expect(await screen.findByText('Clase 4')).toBeTruthy()
    expect(screen.queryByLabelText(/apuntados/u)).toBeNull()
  })

  it('tocar una clase abre su detalle sin salir de Hoy: a la derecha en el ordenador, encima con «Atrás» en el móvil', async () => {
    mockApi([event(1, 0), event(2, 1, { mi_participacion: { rol: 'ALUMNO', serie: false } })])
    renderToday(student)
    await userEvent.click(await screen.findByRole('button', { name: 'Ver Clase 2' }))
    const panel = screen.getByRole('dialog', { name: 'Clase 2' })
    expect(panel.textContent).toContain('Sala principal')
    expect(screen.getByRole('heading', { name: 'Hola, Marc' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    cleanup()
    vi.stubGlobal('innerWidth', 390)
    mockApi([event(2, 1, { mi_participacion: { rol: 'ALUMNO', serie: false } })])
    renderToday(student)
    await userEvent.click(await screen.findByRole('button', { name: 'Ver Clase 2' }))
    expect(screen.getByRole('dialog', { name: 'Clase 2' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Atrás' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('pregunta por la serie solo la primera vez que te apuntas a una clase que se repite', async () => {
    const fetchMock = mockApi([event(1, 1), event(2, 2, { id_horario_recurrente: 4, serie_conocida: true })])
    const user = userEvent.setup()
    renderToday(student)
    const [first, second] = await screen.findAllByRole('button', { name: 'Apuntarme' })

    await user.click(second!)
    // Ya conoce la serie: pregunta solo por ese día antes de apuntar.
    expect(await screen.findByText(/^¿Te apuntas a Clase 2, .+ a las \d\d:\d\d\?$/u)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Sí, me apunto' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url) === '/api/calendar/events/2/participation' && init?.method === 'POST')).toBe(true))
    const body = JSON.parse(String(fetchMock.mock.calls.find(([url]) => String(url) === '/api/calendar/events/2/participation')?.[1]?.body))
    expect(body).toEqual({ scope: 'occurrence', role: 'ALUMNO' })

    await user.click(first!)
    expect(await screen.findByText(/se repite cada semana/u)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'A todas las de la serie' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/calendar/events/1/participation')).toBe(true))
    const seriesBody = JSON.parse(String(fetchMock.mock.calls.find(([url]) => String(url) === '/api/calendar/events/1/participation')?.[1]?.body))
    expect(seriesBody.scope).toBe('series')
  })

  it('al instructor le enseña la clase que da hoy y le deja aceptar una clase asignada', async () => {
    const fetchMock = mockApi([event(5, 0, { id_instructor: 7 })], {
      requests: [{ id_curso_agendado: 9, curso_nombre: 'Taller de abanico', fecha_hora: inDays(3, 11), fecha_hora_fin: inDays(3, 12), sala_nombre: 'Sala pequeña', descripcion: null, organizador_nombre: 'Admin' }],
    })
    const user = userEvent.setup()
    renderToday(instructor)
    expect(await screen.findByText(/Das clase hoy/u)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ver quién viene' })).toBeTruthy()
    expect(screen.getByText('Taller de abanico')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Aceptar' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).includes('/api/calendar/event-requests/9/respond') && init?.method === 'POST')).toBe(true))
  })
  it('el admin ve su Inicio: números de la escuela y todas las clases de hoy con cuántos vienen', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith('/api/calendar/events?')) {
        return json([
          event(1, 0, { asistentes: { alumnos: 6, instructores: 1 } }),
          event(2, 0, { curso_nombre: 'Masterclass de abanico', tipo_curso: 'CURSO_ESPECIAL', estado_instructor: 'PENDIENTE', asistentes: { alumnos: 1, instructores: 0 } }),
          event(3, 2, { curso_nombre: 'Taiji para todos' }),
        ])
      }
      if (url === '/api/calendar/event-notifications') return json({ requests: [], responses: [] })
      if (url.startsWith('/api/database/tables/alumnos/')) return json([{ id_alumno: 1, nombre: 'A', activo: true }, { id_alumno: 2, nombre: 'B', activo: true }, { id_alumno: 3, nombre: 'C', activo: false }])
      if (url === '/api/calendar/instructors') return json([{ id_instructor: 7, nombre: 'Marta Serra', activo: true }])
      if (url === '/api/database/students/exam-ready') return json([{ id_alumno: '1', alumno: 'A', grado: 'Blanco', id_grado_siguiente: '2', grado_siguiente: 'Amarillo', formas: 3 }])
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    renderToday(admin)

    const numbers = await screen.findByLabelText('La escuela en números')
    expect(numbers.textContent).toContain('2alumnos')
    expect(numbers.textContent).toContain('1instructores')
    expect(numbers.textContent).toContain('3clases esta semana')
    expect(screen.getByRole('link', { name: /listos para examen/u }).getAttribute('href')).toBe('/gestion')

    // Todas las clases de hoy, también las que el instructor aún no ha aceptado, con cuántos vienen.
    const today = await screen.findByRole('list', { name: 'Clases de hoy' })
    expect(today.textContent).toContain('Clase 1')
    expect(today.textContent).toContain('Masterclass de abanico')
    expect(screen.getByLabelText('6 apuntados')).toBeTruthy()
    expect(screen.getByLabelText('1 apuntado')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Apuntarme' })).toBeNull()
    expect(screen.getByText('Taiji para todos')).toBeTruthy()
    // El admin no es alumno: no se piden sus avisos de ascenso ni de cancelación.
    expect(fetchMock.mock.calls.some(([url]) => ['/api/me/promotions', '/api/calendar/cancellation-notifications', '/api/me/exam'].includes(url))).toBe(false)
  })

  it('avisa al alumno de que está listo para examen; con «Entendido» deja de salir en Hoy', async () => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/me/exam') return json({ nextGrade: 'Cinturón verde' })
      if (url === '/api/calendar/event-notifications') return json({ requests: [], responses: [] })
      return json([])
    }))
    const user = userEvent.setup()
    renderToday(student)
    expect((await screen.findByText('¡Listo para el examen de Cinturón verde!'))).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByText(/Listo para el examen/u)).toBeNull()
    cleanup()
    renderToday(student)
    await waitFor(() => expect(screen.getByText('Hola, Marc')).toBeTruthy())
    expect(screen.queryByText(/Listo para el examen/u)).toBeNull()
  })

  it('se muestra aunque los avisos de clases lleguen sin el formato esperado', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.startsWith('/api/calendar/events?')) return json([event(1, 1)])
      return json([])
    }))
    renderToday(student)
    expect(await screen.findByText('Clase 1')).toBeTruthy()
  })

  it('pregunta antes de decir «No puedo ir» y no hace nada si se cancela', async () => {
    const fetchMock = mockApi([event(1, 1, { mi_participacion: { rol: 'ALUMNO', serie: false } })])
    const user = userEvent.setup()
    renderToday(student)
    const deletes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')

    await user.click(await screen.findByRole('button', { name: 'No puedo ir' }))
    expect(screen.getByText(/^¿Seguro que no vas a Clase 1 el /u)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(deletes()).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'No puedo ir' }))
    await user.click(screen.getByRole('button', { name: 'No voy' }))
    await waitFor(() => expect(deletes().map(([url]) => String(url))).toEqual(['/api/calendar/events/1/participation?scope=occurrence']))
  })

  it('al apuntarse o desapuntarse, la tarjeta grande se actualiza sola', async () => {
    let joined = false
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') { joined = true; return json({ joined: [2], skipped: [] }) }
      if (init?.method === 'DELETE') { joined = false; return json({}) }
      if (url.startsWith('/api/calendar/events?')) return json([event(1, 0), event(2, 1, joined ? { mi_participacion: { rol: 'ALUMNO', serie: false } } : { id_horario_recurrente: null })])
      if (url === '/api/calendar/event-notifications') return json({ requests: [], responses: [] })
      return json([])
    }))
    const user = userEvent.setup()
    renderToday(student)
    expect(await screen.findByText(/Próxima clase · hoy/u)).toBeTruthy()
    const rows = await screen.findAllByRole('button', { name: 'Apuntarme' })
    await user.click(rows.at(-1)!)
    await user.click(screen.getByRole('button', { name: 'Sí, me apunto' }))
    // La grande pasa a ser la de mañana, a la que va; la de hoy baja a la lista.
    expect(await screen.findByText(/Tu próxima clase · mañana/u)).toBeTruthy()
    expect(screen.getByText('Clase 1').closest('li')).toBeTruthy()
    // Y al decir que no va, vuelve la de hoy.
    await user.click(screen.getByRole('button', { name: 'No puedo ir' }))
    await user.click(screen.getByRole('button', { name: 'No voy' }))
    expect(await screen.findByText(/Próxima clase · hoy/u)).toBeTruthy()
  })
})
