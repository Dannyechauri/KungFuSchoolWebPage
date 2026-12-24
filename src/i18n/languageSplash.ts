import type { Language } from './i18n'

// Pantalla de carga al cambiar de idioma. Cambiar de idioma recarga la app; sin esto se veía como un
// parpadeo. La pantalla (en index.html) se pone antes de recargar, sigue puesta mientras la app vuelve
// a abrirse y se quita con suavidad. Dura siempre un poco, aunque la recarga sea instantánea.
export const SPLASH_STORAGE_KEY = 'wushu-lang-splash'
/** Lo que se ve antes de recargar, para que dé tiempo a aparecer. */
export const BEFORE_RELOAD_MS = 350
/** Duración mínima en total, contando la recarga. */
export const MINIMUM_MS = 1500
const FADE_MS = 250

const texts: Record<Language, string> = { es: 'Cambiando a castellano…', ca: 'Canviant a català…' }

declare global {
  interface Window { __languageSplashAt?: number }
}

/** Pone la pantalla de carga, en el idioma al que se cambia, y después recarga. */
export function reloadWithSplash(language: Language) {
  const page = document.documentElement
  if (page.dataset.languageSplash) return
  const label = document.querySelector('#language-splash p')
  if (label) label.textContent = texts[language]
  page.dataset.languageSplash = 'in'
  window.setTimeout(() => {
    try {
      window.sessionStorage.setItem(SPLASH_STORAGE_KEY, JSON.stringify({ at: Date.now() - BEFORE_RELOAD_MS, text: texts[language] }))
    } catch {
      // Sin almacenamiento: se recarga igual, solo que sin la pantalla al volver.
    }
    window.location.reload()
  }, BEFORE_RELOAD_MS)
}

/** Al volver a abrirse la app: quita la pantalla cuando ya ha pasado su tiempo mínimo. */
export function finishLanguageSplash() {
  const page = document.documentElement
  if (!page.dataset.languageSplash) return
  const elapsed = Date.now() - (window.__languageSplashAt ?? Date.now())
  window.setTimeout(() => {
    page.dataset.languageSplash = 'out'
    window.setTimeout(() => { delete page.dataset.languageSplash }, FADE_MS)
  }, Math.max(200, MINIMUM_MS - FADE_MS - elapsed))
}
