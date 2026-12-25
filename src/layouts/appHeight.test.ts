import { describe, expect, it } from 'vitest'
import styles from '../index.css?raw'
import opening from '../motion/OpeningScreen.tsx?raw'
import layout from './AppLayout.tsx?raw'

// jsdom no mide pantallas: se comprueba que nadie vuelva a pedir a mano el alto que iOS da mal al abrir la app.

describe('alto de la app en el móvil', () => {
  it('instalada usa la pantalla entera (100vh); en el navegador, lo visible (100dvh)', () => {
    const css = styles.replace(/\s+/gu, ' ')
    expect(css).toContain(':root { --app-height: 100dvh; }')
    expect(css).toContain('@media (display-mode: standalone) { :root { --app-height: 100vh; } }')
  })

  it('la pantalla de apertura y el marco de la app toman ese alto, no el suyo propio', () => {
    for (const source of [opening, layout]) {
      expect(source).toContain('h-(--app-height)')
      // Con «lg:» es el ordenador, donde no afecta.
      expect(source).not.toMatch(/(?<!lg:)(?<!lg:min-)\b(?:min-)?h-(?:dvh|svh|screen)\b/u)
    }
    expect(styles.match(/min-height: 100dvh/gu)).toBeNull()
  })
})
