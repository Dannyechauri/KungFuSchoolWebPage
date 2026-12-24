import { createContext } from 'react'

export type AuthUser = {
  authenticated: true
  role: 'ADMIN' | 'INSTRUCTOR' | 'USER'
  userId: number
  displayName: string
  studentId?: number | null
  instructorId?: number | null
}

export type WebRole = AuthUser['role']

export type AuthContextValue = {
  user: AuthUser | null
  isCheckingSession: boolean
  /** Al abrir la app no se ha podido llegar al servidor (no se sabe si hay sesión). */
  connectionLost?: boolean
  retryConnection?: () => void
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
