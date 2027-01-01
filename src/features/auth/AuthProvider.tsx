import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { apiRequest, ApiRequestError, onUnauthorized } from '../../api/client'
import { AuthContext, type AuthUser } from './authContext'
import { canUseWeb } from './permissions'
import { isInstalledApp } from './accountLinks'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  // Sin conexión no se sabe si hay sesión: se dice y se reintenta, en vez de mandar a la pantalla de entrar.
  const [connectionLost, setConnectionLost] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const retryConnection = useCallback(() => setAttempt((count) => count + 1), [])

  // Si el backend da la sesión por caducada en cualquier pantalla, se vuelve al login.
  useEffect(() => onUnauthorized(() => setUser(null)), [])

  useEffect(() => {
    let active = true

    void apiRequest<AuthUser>('/api/auth/me')
      .then((currentUser) => {
        if (!active) return
        setConnectionLost(false)
        setIsCheckingSession(false)
        if (canUseWeb(currentUser.role)) {
          setUser(currentUser)
          return
        }
        setUser(null)
        void apiRequest('/api/auth/logout', { method: 'DELETE' }).catch(() => undefined)
      })
      .catch((error: unknown) => {
        if (!active) return
        const unreachable = !(error instanceof ApiRequestError) || error.status === 0 || (error.status >= 502 && error.status <= 504)
        setConnectionLost(unreachable)
        setIsCheckingSession(unreachable)
        if (!unreachable) setUser(null)
      })

    return () => {
      active = false
    }
  }, [attempt])

  const login = useCallback(async (email: string, password: string) => {
    const currentUser = await apiRequest<AuthUser>('/api/auth/login', {
      method: 'POST',
      // En la app instalada la sesión dura 3 meses; en el navegador, 1 mes (ticket D).
      body: JSON.stringify({ email, password, installedApp: isInstalledApp() }),
    })
    if (!canUseWeb(currentUser.role)) {
      await apiRequest('/api/auth/logout', { method: 'DELETE' }).catch(() => undefined)
      throw new Error('Esta cuenta no tiene acceso a la web.')
    }
    setUser(currentUser)
  }, [])

  // Se sale aunque el backend no responda: la cookie caduca sola y la sesión del
  // servidor expira; lo importante es no dejar a la persona atrapada dentro.
  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'DELETE' })
    } catch {
      // Ignorado a propósito.
    } finally {
      setUser(null)
    }
  }, [])

  return <AuthContext.Provider value={{ user, isCheckingSession, connectionLost, retryConnection, login, logout }}>{children}</AuthContext.Provider>
}
