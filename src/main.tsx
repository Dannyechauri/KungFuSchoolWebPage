import { StrictMode, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router'
import App from './App'
import './index.css'

// Modo demo (npm run build:demo): web estática sin servidor, con datos inventados. Usa rutas
// con # para funcionar en cualquier alojamiento estático (p. ej. GitHub Pages).
const demo = import.meta.env.MODE === 'demo'

function start(DemoBar?: ComponentType) {
  const Router = demo ? HashRouter : BrowserRouter
  // React toma el control del contenedor que hemos definido en index.html.
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {DemoBar ? <DemoBar /> : null}
      {/* El router permite navegar entre páginas sin recargar el documento. */}
      <Router>
        <App />
      </Router>
    </StrictMode>,
  )
}

if (demo) {
  void Promise.all([import('./demo/demoApi'), import('./demo/DemoBar')]).then(async ([{ installDemoApi }, { DemoBar }]) => {
    await installDemoApi()
    start(DemoBar)
  })
} else {
  start()
}
