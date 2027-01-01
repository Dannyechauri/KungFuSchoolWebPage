import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { PasswordInput } from './PasswordInput'

afterEach(cleanup)

function renderPassword() {
  render(
    <label>
      Contraseña
      <PasswordInput visibilityLabel="contraseña" />
    </label>,
  )
  return screen.getByLabelText('Contraseña') as HTMLInputElement
}

describe('PasswordInput', () => {
  it('mantiene el foco y el cursor en el campo al mostrar y ocultar (el teclado del móvil no se cierra)', async () => {
    const user = userEvent.setup()
    const password = renderPassword()
    await user.type(password, 'clave-de-prueba')
    password.setSelectionRange(5, 5)

    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password.type).toBe('text')
    expect(document.activeElement).toBe(password)
    expect([password.selectionStart, password.selectionEnd]).toEqual([5, 5])

    await user.keyboard('X')
    expect(password.value).toBe('claveX-de-prueba')

    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(password.type).toBe('password')
    expect(document.activeElement).toBe(password)
  })

  it('no abre el teclado si el campo no estaba activo', async () => {
    const user = userEvent.setup()
    const password = renderPassword()

    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password.type).toBe('text')
    expect(document.activeElement).not.toBe(password)
  })
})
