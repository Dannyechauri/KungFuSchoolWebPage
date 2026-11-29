import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

function event(id: number, daysAhead: number, name: string) {
  const date = new Date(Date.now() + daysAhead * 86_400_000)
  const pad = (value: number) => String(value).padStart(2, '0')
  const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T18:00:00`
  return { id_curso_agendado: id, fecha_hora: local, fecha_hora_fin: local.replace('18:00', '19:00'), activo: true, curso_nombre: name, curso_tema: 'Base', instructor_nombre: 'Chen Wei' }
}

function renderHome() {
  render(<MemoryRouter><HomePage /></MemoryRouter>)
}

describe('HomePage', () => {
  it('muestra las próximas sesiones del calendario y cuenta todas, no solo cinco', async () => {
    const events = [1, 2, 3, 4, 5, 6, 7].map((day) => event(day, day, `Clase ${day}`))
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith('/api/calendar/events?')) return json(events)
      if (url.includes('/alumnos/')) return json([{ id_alumno: 1, activo: true }, { id_alumno: 2, activo: false }])
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    renderHome()
    expect(await screen.findByText('Clase 1', { selector: 'strong' })).toBeTruthy()
    expect(screen.getByText('7')).toBeTruthy()
    expect(screen.queryByText('Clase 6', { selector: 'strong' })).toBeNull()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/tables/cursos_agendados/'))).toBe(false)
  })

  it('avisa del error en vez de mostrar ceros', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/alumnos/')) return json({ message: 'Error interno' }, 500)
      return json([])
    }))
    renderHome()
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Alumnos activos')).toBeNull()
  })
})
