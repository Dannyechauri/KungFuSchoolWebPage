import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthContext } from './authContext'
import { forgotPasswordFormUrl, newAccountFormUrl } from './accountLinks'
import { LoginPage } from './LoginPage'

afterEach(cleanup)

describe('LoginPage', () => {
  it('lleva al formulario de la escuela para pedir cuenta o contraseña nueva (ticket D)', () => {
    render(
      <AuthContext.Provider value={{ user: null, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <LoginPage />
      </AuthContext.Provider>,
    )
    const links: [string, string][] = [['¿Has olvidado la contraseña?', forgotPasswordFormUrl], ['¿No tienes cuenta? Pídela aquí', newAccountFormUrl]]
    for (const [name, url] of links) {
      const link = screen.getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(url)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(url).toMatch(/^https:\/\/docs\.google\.com\/forms\//u)
    }
    expect(forgotPasswordFormUrl).not.toBe(newAccountFormUrl)
  })
})
