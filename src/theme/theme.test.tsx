import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SettingsSheet } from '../features/settings/SettingsSheet'
import { applyTheme, readThemePreference, resolveTheme, saveThemePreference, THEME_STORAGE_KEY } from './theme'

function mockSystem(dark: boolean) {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: dark && query.includes('dark'), addEventListener: vi.fn(), removeEventListener: vi.fn() })))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.localStorage.removeItem(THEME_STORAGE_KEY)
  delete document.documentElement.dataset.theme
})

describe('tema claro u oscuro', () => {
  it('por defecto sigue al móvil y lo elegido en Ajustes se guarda y se aplica al momento', () => {
    mockSystem(true)
    expect(readThemePreference()).toBe('system')
    expect(resolveTheme('system')).toBe('dark')
    expect(applyTheme()).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    saveThemePreference('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    // Volver a «Automático» borra la preferencia y vuelve a seguir al móvil.
    saveThemePreference('system')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('en Ajustes, «Tema» marca la opción elegida y cambia la app', async () => {
    mockSystem(false)
    const user = userEvent.setup()
    render(<SettingsSheet name="Marc Soler" role="USER" onClose={() => undefined} onLogout={async () => undefined} />)
    const group = screen.getByRole('group', { name: 'Tema' })
    expect(within(group).getByRole('button', { name: 'Automático' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(group).getByRole('button', { name: 'Oscuro' }))
    expect(group.querySelector('[aria-pressed="true"]')?.textContent).toBe('Oscuro')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })
})
