import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '../../layouts/AppLayout'
import { AuthContext, type AuthUser } from '../auth/authContext'
import { StudentFilePage } from './StudentFilePage'
import { StudentsPage } from './StudentsPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })

const admin: AuthUser = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Admin', studentId: null }
const instructor: AuthUser = { authenticated: true, role: 'INSTRUCTOR', userId: 2, displayName: 'Marta Serra', studentId: 2, instructorId: 7 }

const tables: Record<string, unknown[]> = {
  alumnos: [
    { id_alumno: '10', nombre: 'Marc Soler', activo: true, id_grado: '1', es_instructor: false, id_estilo_principal: '1', fecha_ingreso: '2024-01-10' },
    { id_alumno: '11', nombre: 'Aina Puig', activo: true, id_grado: '2', es_instructor: false, id_estilo_principal: '2', fecha_ingreso: '2023-05-01' },
    { id_alumno: '12', nombre: 'Baja Antigua', activo: false, id_grado: '1', es_instructor: false, id_estilo_principal: '1', fecha_ingreso: '2020-01-01' },
  ],
  grados: [
    { id_grado: '1', nombre: 'Cinturón amarillo', color_cinturon: 'Amarillo', id_estilo: '1', orden_grado: 1 },
    { id_grado: '2', nombre: 'Cinturón verde', color_cinturon: 'Verde', id_estilo: '2', orden_grado: 3 },
  ],
  estilos: [{ id_estilo: '1', nombre: 'Hung Gar' }, { id_estilo: '2', nombre: 'Shaolin Norte' }],
  formas: [
    { id_forma: '100', nombre: 'Mui Fah', id_estilo: '1', descripcion: null },
    { id_forma: '101', nombre: 'Fu Pao', id_estilo: '1', descripcion: null },
    { id_forma: '102', nombre: 'Lau Gar', id_estilo: '1', descripcion: null },
    { id_forma: '200', nombre: 'Lanza', id_estilo: '2', descripcion: null },
  ],
  grado_forma: [
    { id_grado: '1', id_forma: '100', es_opcional: false },
    { id_grado: '1', id_forma: '101', es_opcional: false },
  ],
}

function mockApi() {
  const calls: { url: string; init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    const table = /^\/api\/database\/tables\/([a-z_]+)\/rows/u.exec(url)?.[1]
    if (table) return json(tables[table] ?? [])
    if (url === '/api/database/students/pending-validations') {
      return json([{ id_alumno: '10', alumno: 'Marc Soler', id_forma: '101', forma: 'Fu Pao', id_estilo: '1', estilo: 'Hung Gar', fecha_actualizacion: '2026-12-01' }])
    }
    if (url === '/api/database/students/10/known-forms' && init?.method === 'POST') return json({ added: JSON.parse(String(init.body)).formIds, alreadyKnown: [] })
    if (url === '/api/database/students/10/known-forms') {
      return json([{ id_forma: '100', fecha_aprendida: '2025-03-04', nombre: 'Mui Fah', id_estilo: '1', estilo: 'Hung Gar' }])
    }
    if (url === '/api/database/students/10/learning-forms') return json([{ id_forma: '101', porcentaje: 100, fecha_actualizacion: '2026-12-01' }])
    if (url.endsWith('/comments')) return json([])
    return json([])
  }))
  return calls
}

function renderAt(user: AuthUser, path: string) {
  return render(
    <AuthContext.Provider value={{ user, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/alumnos" element={<StudentsPage />} />
          <Route path="/gestion" element={<StudentsPage management />} />
          <Route path="/alumnos/:studentId" element={<StudentFilePage />} />
          <Route path="/gestion/alumnos/:studentId" element={<StudentFilePage management />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Alumnos y Gestión', () => {
  it('lista solo los alumnos activos, filtra por estilo y busca por nombre', async () => {
    mockApi()
    const user = userEvent.setup()
    renderAt(instructor, '/alumnos')
    const list = await screen.findByRole('list', { name: 'Lista de alumnos' })
    expect(within(list).getAllByRole('link').map((link) => link.textContent)).toEqual([
      expect.stringContaining('Aina Puig'), expect.stringContaining('Marc Soler'),
    ])
    expect(screen.queryByText('Baja Antigua')).toBeNull()
    expect(screen.queryByText(/Para validar/u)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Hung Gar · 1' }))
    expect(within(list).getAllByRole('link')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Todos · 2' }))
    await user.type(screen.getByLabelText('Buscar alumno'), 'aina')
    expect(within(screen.getByRole('list', { name: 'Lista de alumnos' })).getByRole('link').getAttribute('href')).toBe('/alumnos/11')
  })

  it('en Gestión el admin ve lo pendiente de validar y lo valida con fecha de hoy', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion')
    expect(await screen.findByText('Para validar · 1')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Validar Fu Pao de Marc Soler' }))
    await waitFor(() => expect(screen.queryByText('Para validar · 1')).toBeNull())
    const post = calls.find((call) => call.init?.method === 'POST')!
    expect(post.url).toBe('/api/database/students/10/known-forms')
    expect(JSON.parse(String(post.init?.body))).toEqual({ formIds: ['101'], learnedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/u) })
    expect(screen.getByRole('link', { name: /Modo avanzado/u }).getAttribute('href')).toBe('/datos')
  })

  it('en la ficha, el instructor ve «por validar» pero solo el admin puede validar', async () => {
    mockApi()
    renderAt(instructor, '/alumnos/10')
    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect(await screen.findByText('100 % · por validar')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Validar' })).toBeNull()
    expect(screen.queryByRole('button', { name: '+ Añadir formas sabidas' })).toBeNull()
    cleanup()

    mockApi()
    renderAt(admin, '/gestion/alumnos/10')
    expect(await screen.findByRole('button', { name: 'Validar' })).toBeTruthy()
  })

  it('el selector agrupa las formas por estilo, con el del alumno primero, y añade varias a la vez', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: '+ Añadir formas sabidas' }))
    const dialog = screen.getByRole('dialog', { name: 'Añadir formas sabidas' })
    expect(within(dialog).getByRole('button', { name: 'Hung Gar · su estilo' }).getAttribute('aria-pressed')).toBe('true')
    // La que ya sabe, marcada y desactivada; las de su grado, señaladas.
    expect((within(dialog).getByRole('checkbox', { name: /Mui Fah/u }) as HTMLInputElement).disabled).toBe(true)
    expect(within(dialog).getByText('de su grado')).toBeTruthy()
    expect(within(dialog).queryByText('Lanza')).toBeNull()

    await user.click(within(dialog).getByRole('button', { name: 'Todos' }))
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Hung Gar', 'Shaolin Norte'])
    // Con «Todos», el estilo del alumno abierto y el resto plegado, a un toque.
    expect(within(dialog).queryByRole('checkbox', { name: /Lanza/u })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: /Shaolin Norte\s*1/u }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Fu Pao/u }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Lanza/u }))
    await user.click(within(dialog).getByRole('button', { name: 'Añadir 2 formas' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const post = calls.find((call) => call.init?.method === 'POST')!
    expect(JSON.parse(String(post.init?.body)).formIds).toEqual(['101', '200'])
    expect(screen.getByRole('status').textContent).toContain('2 formas añadidas')
  })
})

describe('Menú', () => {
  it('el botón activo lleva relleno y halo, también el central; los demás no', () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ requests: [], responses: [] })))
    const layout = (path: string) => render(
      <AuthContext.Provider value={{ user: instructor, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path="*" element={<AppLayout />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    const centerIcon = () => screen.getByRole('link', { name: /Hoy/u }).querySelector('span')!.className
    layout('/')
    expect(centerIcon()).toContain('max-lg:outline-gold/45')
    cleanup()
    layout('/calendario')
    expect(centerIcon()).not.toContain('max-lg:outline-gold/45')
    // El activo (Calendario) lleva el mismo halo que llevaría el central.
    expect(screen.getByRole('link', { name: /Calendario/u }).querySelector('span')!.className).toContain('max-lg:outline-gold/45')
  })
})
