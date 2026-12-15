// Tema de la app (ticket #32): claro (el de siempre) u oscuro. Por defecto sigue al móvil
// («Automático»); en Ajustes se puede fijar. Se guarda en este dispositivo.
export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'wushu-theme'
const darkQuery = '(prefers-color-scheme: dark)'
// Color de la barra del navegador y de la app instalada (el de la cabecera en cada tema).
const themeColors: Record<ResolvedTheme, string> = { light: '#221512', dark: '#0f0907' }

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference
  return typeof window.matchMedia === 'function' && window.matchMedia(darkQuery).matches ? 'dark' : 'light'
}

/** Pinta el tema en la página: `data-theme` en <html> y el color de la barra. */
export function applyTheme(preference: ThemePreference = readThemePreference()) {
  const resolved = resolveTheme(preference)
  document.documentElement.dataset.theme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[resolved])
  return resolved
}

export function saveThemePreference(preference: ThemePreference) {
  try {
    if (preference === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Sin almacenamiento (p. ej. navegación privada): el tema vale para esta visita.
  }
  applyTheme(preference)
}

/** En «Automático», si el móvil cambia de claro a oscuro (o al revés) con la app abierta, la app le sigue. */
export function followSystemTheme() {
  if (typeof window.matchMedia !== 'function') return () => undefined
  const query = window.matchMedia(darkQuery)
  const onChange = () => { if (readThemePreference() === 'system') applyTheme('system') }
  query.addEventListener?.('change', onChange)
  return () => query.removeEventListener?.('change', onChange)
}
