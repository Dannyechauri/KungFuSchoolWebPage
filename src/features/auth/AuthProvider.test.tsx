import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../../api/client'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const admin = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Admin' }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

function Probe() {
  const { user, isCheckingSession, logout } = useAuth()
  if (isCheckingSession) return <p>Comprobando</p>
  return (
    <div>
      <p>{user ? `Dentro: ${user.displayName}` : 'Fuera'}</p>
      <button type="button" onClick={() => void logout()}>Salir</button>
    </div>
  )
}

describe('AuthProvider', () => {
  it('cierra la sesión en la web aunque el backend no responda', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/auth/me') return json(admin)
      throw new TypeError('Failed to fetch')
    }))
    render(<AuthProvider><Probe /></AuthProvider>)
    expect(await screen.findByText('Dentro: Admin')).toBeTruthy()
    await act(async () => { screen.getByRole('button', { name: 'Salir' }).click() })
    expect(await screen.findByText('Fuera')).toBeTruthy()
  })

  it('vuelve al login cuando el backend da la sesión por caducada', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/auth/me') return json(admin)
      return json({ message: 'Inicie sesión para continuar' }, 401)
    }))
    render(<AuthProvider><Probe /></AuthProvider>)
    expect(await screen.findByText('Dentro: Admin')).toBeTruthy()
    await act(async () => { await apiRequest('/api/calendar/events').catch(() => undefined) })
    await waitFor(() => expect(screen.getByText('Fuera')).toBeTruthy())
  })
})
