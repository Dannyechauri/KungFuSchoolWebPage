import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Solo para poder leer index.css en src/layouts/appHeight.test.ts.
    css: { include: /index\.css/ },
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    clearMocks: true,
    // Las páginas de calendario y datos son pesadas en jsdom; con margen las pruebas no dependen de la carga del equipo.
    testTimeout: 20_000,
  },
})
