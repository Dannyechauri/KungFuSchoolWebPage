import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthUser } from '../features/auth/authContext'
import { PerformancePage } from './PerformancePage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const student: AuthUser = { authenticated: true, role: 'USER', userId: 10, displayName: 'Marc', studentId: 10 }
const confirmers = [{ id: 21, name: 'Marta Serra' }, { id: 22, name: 'Chen Wei' }]

function todaysRecord(resolved: boolean) {
  return {
    id: 5, studentId: 10, studentName: 'Marc', date: today(),
    approvedAt: resolved ? `${today()}T20:00:00Z` : null, rejectedAt: null, resolvedByAdmin: false,
    physicalWork: true, cardioWork: false, stretching: true, attendedClass: false,
    forms: [],
    confirmations: confirmers.map(({ id, name }) => ({ studentId: id, name, status: resolved ? 'CONFIRMED' : 'PENDING' })),
  }
}

function mockApi(records: unknown[]) {
  const body = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/performance/records') return body(records)
    if (url === '/api/performance/rankings') return body({ month: today().slice(0, 7), attendance: [], stretching: [], strength: [], cardio: [], forms: [], overall: [] })
    if (url === '/api/performance/confirmers') return body(confirmers)
    return body([])
  }))
}

function renderPage() {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user: student, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <PerformancePage />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

describe('PerformancePage', () => {
  it('abre el formulario con lo ya registrado hoy en vez de vacío', async () => {
    mockApi([todaysRecord(false)])
    renderPage()
    expect(await screen.findByText('Ya registraste esta fecha: puedes corregirla mientras esté pendiente de confirmar.')).toBeTruthy()
    expect((screen.getByLabelText('Trabajo físico') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('Estiramiento') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('Trabajo cardiovascular') as HTMLInputElement).checked).toBe(false)
    expect((screen.getByRole('button', { name: 'Guardar desempeño' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('no deja volver a guardar un día ya aprobado o rechazado', async () => {
    mockApi([todaysRecord(true)])
    renderPage()
    expect(await screen.findByText('Este día ya está aprobado o rechazado y no se puede cambiar.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Guardar desempeño' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('limita la fecha al mes en curso', async () => {
    mockApi([])
    renderPage()
    const date = await screen.findByLabelText('Fecha') as HTMLInputElement
    expect(date.min).toBe(`${today().slice(0, 7)}-01`)
    expect(date.max).toBe(today())
  })
})
