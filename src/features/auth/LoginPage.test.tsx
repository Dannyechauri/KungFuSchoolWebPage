import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthContext } from './authContext'
import { forgotPasswordFormUrl, newAccountFormUrl } from './accountLinks'
import { LoginPage } from './LoginPage'

afterEach(cleanup)

describe('LoginPage', () => {
  it('permite mostrar y ocultar la contraseña sin modificarla ni enviar el formulario', async () => {
    const user = userEvent.setup()
    let submitted = false
    render(
      <AuthContext.Provider value={{ user: null, isCheckingSession: false, login: async () => { submitted = true }, logout: async () => undefined }}>
        <LoginPage />
      </AuthContext.Provider>,
    )
    const password = screen.getByLabelText('Contraseña') as HTMLInputElement
    await user.type(password, 'clave-de-prueba')
    expect(password.type).toBe('password')
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password.type).toBe('text')
    expect(password.value).toBe('clave-de-prueba')
    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(password.type).toBe('password')
    expect(password.value).toBe('clave-de-prueba')
    expect(submitted).toBe(false)
  })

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
