import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../../api/client'
import { OpeningScreen } from '../../motion/OpeningScreen'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const admin = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Admin' }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

function Probe() {
  const { user, isCheckingSession, connectionLost = false, retryConnection, login, logout } = useAuth()
  if (isCheckingSession) return <OpeningScreen lost={connectionLost} onRetry={() => retryConnection?.()} />
  return (
    <div>
      <p>{user ? `Dentro: ${user.displayName}` : 'Fuera'}</p>
      <button type="button" onClick={() => void logout()}>Salir</button>
      <button type="button" onClick={() => void login('a@b.es', 'clave-de-prueba')}>Entrar</button>
    </div>
  )
}

describe('AuthProvider', () => {
  it('al entrar, dice al servidor si es la app instalada (sesión de 3 meses) o el navegador (1 mes)', async () => {
    const bodies: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/me') return json({ message: 'No autenticado' }, 401)
      bodies.push(JSON.parse(String(init?.body)))
      return json(admin)
    }))
    for (const installed of [false, true]) {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: installed && query === '(display-mode: standalone)' }))
      render(<AuthProvider><Probe /></AuthProvider>)
      const enter = await screen.findByRole('button', { name: 'Entrar' })
      await act(async () => { enter.click() })
      await waitFor(() => expect(bodies).toHaveLength(installed ? 2 : 1))
      cleanup()
    }
    expect(bodies).toEqual([
      { email: 'a@b.es', password: 'clave-de-prueba', installedApp: false },
      { email: 'a@b.es', password: 'clave-de-prueba', installedApp: true },
    ])
  })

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

  it('sin conexión al abrir, lo dice y deja reintentar, en vez de mandar a la pantalla de entrar', async () => {
    let online = false
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (!online) throw new TypeError('Failed to fetch')
      return json(admin)
    }))
    render(<AuthProvider><Probe /></AuthProvider>)
    expect((await screen.findByRole('alert')).textContent).toContain('No podemos conectar')
    expect(screen.queryByText('Fuera')).toBeNull()
    online = true
    await act(async () => { screen.getByRole('button', { name: 'Volver a intentar' }).click() })
    expect(await screen.findByText('Dentro: Admin')).toBeTruthy()
  })

  it('cuando vuelve la conexión sigue sola, y si la sesión había caducado, va a la pantalla de entrar', async () => {
    let online = false
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (!online) return json({ message: 'Bad gateway' }, 502)
      return json({ message: 'Inicie sesión para continuar' }, 401)
    }))
    render(<AuthProvider><Probe /></AuthProvider>)
    expect(await screen.findByRole('alert')).toBeTruthy()
    online = true
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(await screen.findByText('Fuera')).toBeTruthy()
  })
})
