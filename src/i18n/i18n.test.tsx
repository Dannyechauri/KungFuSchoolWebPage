import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalan, catalanPatterns } from './ca'
import { resolveLanguage, setActiveLanguage, startTranslating, systemLanguage, t } from './i18n'

afterEach(() => {
  cleanup()
  setActiveLanguage('es')
  vi.unstubAllGlobals()
})

describe('idioma', () => {
  it('detecta el catalán del móvil y respeta lo elegido en Ajustes', () => {
    vi.stubGlobal('navigator', { languages: ['ca-ES', 'es-ES'], language: 'ca-ES' })
    expect(systemLanguage()).toBe('ca')
    expect(resolveLanguage('system')).toBe('ca')
    expect(resolveLanguage('es')).toBe('es')
    vi.stubGlobal('navigator', { languages: ['en-GB', 'es'], language: 'en-GB' })
    expect(systemLanguage()).toBe('es')
  })

  it('en castellano no cambia nada; en catalán traduce frases, frases con datos, recuentos y partes', () => {
    expect(t('Cerrar sesión')).toBe('Cerrar sesión')
    setActiveLanguage('ca')
    expect(t('Cerrar sesión')).toBe('Tanca la sessió')
    expect(t('  Iniciar sesión ')).toBe('  Inicia sessió ')
    expect(t('Te faltan 3 optativas por indicar')).toBe('Et falten 3 optatives per indicar')
    expect(t('3 formas · 1 opcional')).toBe('3 formes · 1 opcional')
    expect(t('Marta Serra')).toBe('Marta Serra')
  })

  it('el diccionario no tiene huecos descolocados', () => {
    for (const [spanish, catalanText] of catalanPatterns) {
      expect(catalanText.match(/\{\d+\}/gu)?.sort()).toEqual(spanish.match(/\{\d+\}/gu)?.sort())
    }
    expect(Object.values(catalan).every((value) => value.trim().length > 0)).toBe(true)
  })

  it('con el catalán activo traduce lo que se pinta, también al cambiar, y no toca lo marcado con translate="no"', async () => {
    setActiveLanguage('ca')
    const stop = startTranslating(document.body)
    const { rerender } = render(<div><button type="button" aria-label="Cerrar">Guardar cambios</button><span translate="no">Castellano</span></div>)
    await Promise.resolve()
    expect(screen.getByRole('button', { name: 'Tanca' }).textContent).toBe('Desa els canvis')
    expect(screen.getByText('Castellano')).toBeTruthy()
    rerender(<div><button type="button" aria-label="Cerrar">Cancelar</button><span translate="no">Castellano</span></div>)
    await Promise.resolve()
    expect(screen.getByRole('button', { name: 'Tanca' }).textContent).toBe('Cancel·lar')
    expect(document.documentElement.lang).toBe('ca')
    stop()
  })
})
