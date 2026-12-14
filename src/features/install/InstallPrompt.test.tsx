import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InstallPrompt, installPlatform } from './InstallPrompt'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const MAC_FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:130.0) Gecko/20100101 Firefox/130.0'

function asDevice(userAgent: string) {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.localStorage.removeItem('wushu-instalar-cerrado')
})

describe('InstallPrompt', () => {
  it('reconoce iPhone, iPad (que se presenta como Mac táctil), Android y Safari del Mac', () => {
    expect(installPlatform({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe('ios')
    expect(installPlatform({ userAgent: MAC_SAFARI, maxTouchPoints: 5 })).toBe('ios')
    expect(installPlatform({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe('android')
    expect(installPlatform({ userAgent: MAC_SAFARI, maxTouchPoints: 0 })).toBe('mac-safari')
    expect(installPlatform({ userAgent: MAC_FIREFOX, maxTouchPoints: 0 })).toBe('other')
  })

  it('en el iPhone explica los pasos y, con la ✕, no vuelve a salir', async () => {
    asDevice(IPHONE)
    render(<InstallPrompt />)
    expect(screen.getByText(/Añadir a pantalla de inicio/u)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'No mostrar más' }))
    expect(screen.queryByRole('complementary', { name: 'Instalar la app' })).toBeNull()
    cleanup()
    render(<InstallPrompt />)
    expect(screen.queryByRole('complementary', { name: 'Instalar la app' })).toBeNull()
  })

  it('no sale si ya se usa la app instalada ni en navegadores sin forma de instalar', () => {
    asDevice(IPHONE)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(display-mode: standalone)' }))
    render(<InstallPrompt />)
    expect(screen.queryByRole('complementary', { name: 'Instalar la app' })).toBeNull()
    cleanup()
    vi.unstubAllGlobals()
    asDevice(MAC_FIREFOX)
    render(<InstallPrompt />)
    expect(screen.queryByRole('complementary', { name: 'Instalar la app' })).toBeNull()
  })
})
