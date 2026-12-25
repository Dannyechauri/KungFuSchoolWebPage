import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router'
import App from './App'
import './index.css'
import './motion/motion.css'
import { keepFullHeight } from './layouts/fullHeight'
import { listenTaps } from './motion/taps'
import { startTranslating } from './i18n/i18n'
import { finishLanguageSplash } from './i18n/languageSplash'
import { applyTheme, followSystemTheme } from './theme/theme'

// Modo demo (npm run build:demo): web estática sin servidor, con datos inventados. Usa rutas
// con # para funcionar en cualquier alojamiento estático (p. ej. GitHub Pages).
const demo = import.meta.env.MODE === 'demo'

function start() {
  // iPhone con la app instalada: que la pantalla mida lo que mide antes de pintar nada.
  keepFullHeight()
  // Tema claro u oscuro (ya aplicado por index.html; aquí, por si se abre sin ese script) y seguir al
  // móvil si está en «Automático».
  applyTheme()
  followSystemTheme()
  // Idioma: en catalán se traduce lo que se pinta (antes de que se vea); en castellano no hace nada.
  startTranslating()
  const Router = demo ? HashRouter : BrowserRouter
  // React toma el control del contenedor que hemos definido en index.html.
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {/* El router permite navegar entre páginas sin recargar el documento. */}
      <Router>
        <App />
      </Router>
    </StrictMode>,
  )
  finishLanguageSplash()
  listenTaps(document)
}

if (demo) {
  void import('./demo/demoApi').then(async ({ installDemoApi }) => {
    await installDemoApi()
    start()
  })
} else {
  start()
}
