import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalan, catalanPatterns } from './ca'
import { LANGUAGE_STORAGE_KEY, resolveLanguage, setActiveLanguage, setSchoolTexts, startTranslating, systemLanguage, t } from './i18n'
import { BEFORE_RELOAD_MS, finishLanguageSplash, MINIMUM_MS, SPLASH_STORAGE_KEY } from './languageSplash'
import { LanguageChoice } from '../features/settings/SettingsSheet'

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
    // Avisos de Hoy: el día y la hora dentro de la frase.
    expect(t(' de hoy a las 18:30.')).toBe(" d'avui a les 18:30.")
    expect(t(' del dijous 24 a las 18:30.')).toBe(' de dijous 24 a les 18:30.')
    expect(t(' · mañana a las 9:30')).toBe(' · demà a les 9:30')
    // Un texto de la escuela no se traduce a medias.
    expect(t('Trae protecciones a las clases')).toBe('Trae protecciones a las clases')
    expect(t('¿Te apuntas a Taiji, todos los dilluns a las 18:30?')).toContain('tots els dilluns')
  })

  it('los nombres de la escuela en catalán salen solos y dentro de las frases, y al llegar traducen lo que ya se ve', async () => {
    setActiveLanguage('ca')
    const stop = startTranslating(document.body)
    render(<p>Cinturón Verde</p>)
    await Promise.resolve()
    expect(screen.getByText('Cinturón Verde')).toBeTruthy()
    setSchoolTexts({ 'Cinturón Verde': 'Cinturó Verd', 'Shaolin Norte': 'Shaolin Nord', Lanza: 'Llança' })
    expect(screen.getByText('Cinturó Verd')).toBeTruthy()
    expect(t(' · Shaolin Norte')).toBe(' · Shaolin Nord')
    expect(t('¿Eximir a Marc Soler de Lanza? La sustituta queda por elegir.')).toBe('Vols eximir Marc Soler de Llança? La substituta queda per triar.')
    expect(t('Lanza Serpiente')).toBe('Lanza Serpiente')
    // Con el nombre de una persona en medio, se traduce lo de la escuela y nada más.
    expect(t('Lanza · Marta Serra')).toBe('Llança · Marta Serra')
    expect(t('Clase diaria · mañana')).toBe('Clase diaria · mañana')
    // En castellano no se tocan.
    setActiveLanguage('es')
    expect(t('Lanza')).toBe('Lanza')
    setSchoolTexts({})
    stop()
  })

  it('el diccionario no tiene huecos descolocados', () => {
    for (const [spanish, catalanText] of catalanPatterns) {
      expect(catalanText.match(/\{\d+\}/gu)?.sort()).toEqual(spanish.replace(/:(?:hora|num)\}/gu, '}').match(/\{\d+\}/gu)?.sort())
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

  it('en Ajustes, cambiar de idioma pregunta antes, porque la app se vuelve a abrir', () => {
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY)
    vi.useFakeTimers()
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    render(<LanguageChoice />)
    fireEvent.click(screen.getByRole('button', { name: 'Català' }))
    expect(screen.getByText('Para cambiar el idioma, la app se volverá a abrir. ¿Cambiar ahora?')).toBeTruthy()
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByText('Para cambiar el idioma, la app se volverá a abrir. ¿Cambiar ahora?')).toBeNull()
    expect(reload).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Català' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sí, cambiar' }))
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ca')
    // Primero se ve la pantalla de carga; después se recarga, y al volver sigue puesta.
    expect(document.documentElement.dataset.languageSplash).toBe('in')
    expect(reload).not.toHaveBeenCalled()
    vi.advanceTimersByTime(BEFORE_RELOAD_MS)
    expect(reload).toHaveBeenCalledOnce()
    expect(JSON.parse(window.sessionStorage.getItem(SPLASH_STORAGE_KEY)!)).toMatchObject({ text: 'Canviant a català' })
    window.__languageSplashAt = Date.now() - BEFORE_RELOAD_MS
    finishLanguageSplash()
    vi.advanceTimersByTime(600)
    expect(document.documentElement.dataset.languageSplash).toBe('in')
    vi.advanceTimersByTime(MINIMUM_MS)
    expect(document.documentElement.dataset.languageSplash).toBeUndefined()
    vi.useRealTimers()
    window.sessionStorage.removeItem(SPLASH_STORAGE_KEY)
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY)
  })

  it('el aviso de cumpleaños de Hoy se lee bien en catalán, con sus trozos juntos', async () => {
    setActiveLanguage('ca')
    const stop = startTranslating(document.body)
    const { container } = render(<p>Hoy {'cumple'} <strong>Marta</strong>. ¡{'Felicítale'} en clase!</p>)
    await Promise.resolve()
    expect(container.textContent).toContain("Marta. Felicita'l a classe!")
    stop()
  })
})
