import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CoursesPage } from './CoursesPage'
import { ManagementPage } from './ManagementPage'
import { RoomsPage } from './RoomsPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

type Call = { url: string; method: string; body: unknown }

function mockApi(overrides: (url: string, init?: RequestInit) => Response | undefined = () => undefined) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const override = overrides(url, init)
    if (override) return override
    if (init?.method && init.method !== 'GET') return json({})
    if (url.startsWith('/api/database/tables/alumnos/')) return json([{ id_alumno: 1, nombre: 'Aina', activo: true }, { id_alumno: 2, nombre: 'Biel', activo: true }, { id_alumno: 3, nombre: 'Baja', activo: false }])
    if (url === '/api/calendar/courses') {
      return json([
        { id_curso: 1, nombre: 'Clase diaria · tarde', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL' },
        { id_curso: 2, nombre: 'Clase diaria · mañana', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL' },
        { id_curso: 3, nombre: 'Seminario Taiji', tema: 'Taiji', descripcion: 'Fin de semana', tipo_curso: 'CURSO_ESPECIAL' },
      ])
    }
    if (url === '/api/calendar/rooms') return json([{ id_sala: 1, nombre: 'Sala principal', activo: true }, { id_sala: 2, nombre: 'Patio', activo: false }])
    if (url === '/api/database/students/pending-validations') return json([{ id_alumno: '1', alumno: 'Aina', id_forma: '9', forma: 'Tan Tui', id_estilo: '1', estilo: 'Shaolin Norte', fecha_actualizacion: '2026-12-01' }])
    return json([])
  }))
  return calls
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gestion" element={<ManagementPage />} />
        <Route path="/gestion/cursos" element={<CoursesPage />} />
        <Route path="/gestion/salas" element={<RoomsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Gestión por tareas (C2)', () => {
  it('muestra lo pendiente arriba, las tareas con su recuento y el modo avanzado aparte', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt('/gestion')
    const tasks = await screen.findByRole('list', { name: 'Tareas de gestión' })
    await waitFor(() => expect(within(tasks).getByRole('link', { name: /Alumnos/u }).textContent).toContain('2 activos'))
    expect(within(tasks).getByRole('link', { name: /Cursos/u }).textContent).toContain('2 habituales · 1 especial')
    expect(within(tasks).getByRole('link', { name: /Salas/u }).textContent).toContain('1 activa')
    expect(within(tasks).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/gestion/alumnos', '/gestion/cursos', '/gestion/salas'])
    expect(screen.getByRole('link', { name: /Modo avanzado/u }).getAttribute('href')).toBe('/datos')

    expect(screen.getByText('Para validar · 1')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Validar Tan Tui de Aina' }))
    await waitFor(() => expect(screen.queryByText('Para validar · 1')).toBeNull())
    const post = calls.find((call) => call.method === 'POST')!
    expect(post.url).toBe('/api/database/students/1/known-forms')
    expect(post.body).toEqual({ formIds: ['9'], learnedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/u) })
  })

  it('Cursos: habituales y especiales por separado, editar en una hoja y crear uno nuevo', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt('/gestion/cursos')
    const list = await screen.findByRole('list', { name: 'Lista de cursos' })
    expect(within(list).getAllByRole('button').map((button) => button.textContent)).toEqual([
      expect.stringContaining('Clase diaria · mañana'), expect.stringContaining('Clase diaria · tarde'),
    ])
    await user.click(screen.getByRole('button', { name: 'Especiales · 1' }))
    expect(screen.getByRole('list', { name: 'Lista de cursos' }).textContent).toContain('Taiji · Fin de semana')

    await user.click(screen.getByRole('button', { name: /Seminario Taiji/u }))
    const sheet = screen.getByRole('dialog', { name: 'Seminario Taiji' })
    const name = within(sheet).getByLabelText('Nombre')
    await user.clear(name)
    await user.type(name, 'Seminario Taiji Chen')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/courses/3', body: { nombre: 'Seminario Taiji Chen', tipo_curso: 'CURSO_ESPECIAL' } })
    expect(screen.getByRole('status').textContent).toBe('Curso actualizado.')

    // Un curso nuevo sale ya del tipo que estás mirando.
    await user.click(screen.getByRole('button', { name: '+ Nuevo curso' }))
    const create = screen.getByRole('dialog', { name: 'Nuevo curso' })
    await user.type(within(create).getByLabelText('Nombre'), 'Taller de abanico')
    await user.type(within(create).getByLabelText('Tema'), 'Armas')
    await user.click(screen.getByRole('button', { name: 'Crear curso' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true))
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({ url: '/api/calendar/courses', body: { nombre: 'Taller de abanico', tema: 'Armas', descripcion: null, tipo_curso: 'CURSO_ESPECIAL' } })
  })

  it('Salas: se activan o desactivan con un toque y avisa si aún tiene clases', async () => {
    const calls = mockApi((url, init) => (url === '/api/calendar/rooms/1' && init?.method === 'PATCH' ? json({ message: 'Tiene actividades futuras' }, 409) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion/salas')
    await user.click(await screen.findByRole('switch', { name: 'Patio activa' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/rooms/2', body: { activo: true } }))

    await user.click(screen.getByRole('switch', { name: 'Sala principal activa' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Mueve o cancela las clases futuras')
  })
})
