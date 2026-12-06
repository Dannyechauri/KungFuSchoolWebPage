import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthContext } from './authContext'
import { accountFormUrl } from './accountLinks'
import { LoginPage } from './LoginPage'

afterEach(cleanup)

describe('LoginPage', () => {
  it('lleva al formulario de la escuela para pedir cuenta o contraseña nueva (ticket D)', () => {
    render(
      <AuthContext.Provider value={{ user: null, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <LoginPage />
      </AuthContext.Provider>,
    )
    for (const name of ['¿Has olvidado la contraseña?', '¿No tienes cuenta? Pídela aquí']) {
      const link = screen.getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(accountFormUrl)
      expect(link.getAttribute('target')).toBe('_blank')
    }
    expect(accountFormUrl).toMatch(/^https:\/\/docs\.google\.com\/forms\//u)
  })
})
