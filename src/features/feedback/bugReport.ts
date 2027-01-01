import { version } from '../../../package.json'
import { isInstalledApp, schoolEmail } from '../auth/accountLinks'

// Avisar de un fallo (ticket P #15): tercer formulario de Google de la escuela. Se abre con el
// dispositivo ya rellenado; las capturas se mandan por correo (subir archivos a un formulario de
// Google obliga a iniciar sesión con Google).
export const bugReportFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSeBvW0qq83Aazqiexc-lu1rZ-jGiIG6eG7B6lce6vVEypPfwQ/viewform'
const ENTRY_DEVICE = 'entry.932470149'

/** Resumen corto del dispositivo, p. ej. «iPhone · Safari · app instalada · 390×844 · v1.2.0». */
export function deviceSummary(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = window.navigator) {
  const ua = nav.userAgent
  const system = /iPhone/u.test(ua) ? 'iPhone'
    : /iPad/u.test(ua) || (/Macintosh/u.test(ua) && nav.maxTouchPoints > 1) ? 'iPad'
      : /Android/u.test(ua) ? 'Android'
        : /Macintosh/u.test(ua) ? 'Mac'
          : /Windows/u.test(ua) ? 'Windows'
            : /Linux/u.test(ua) ? 'Linux' : 'Otro'
  const browser = /SamsungBrowser/u.test(ua) ? 'Samsung Internet'
    : /Edg/u.test(ua) ? 'Edge'
      : /Firefox|FxiOS/u.test(ua) ? 'Firefox'
        : /Chrome|CriOS/u.test(ua) ? 'Chrome'
          : /Safari/u.test(ua) ? 'Safari' : 'otro navegador'
  return [system, browser, isInstalledApp() ? 'app instalada' : 'navegador', `${window.innerWidth}×${window.innerHeight}`, `v${version}`].join(' · ')
}

/** Enlace al formulario con el dispositivo ya puesto (qué pasó y dónde lo explica quien escribe). */
export function bugReportUrl() {
  if (import.meta.env.MODE === 'demo') return './formularios/avisar-de-un-fallo.html'
  const params = new URLSearchParams({ usp: 'pp_url', [ENTRY_DEVICE]: deviceSummary() })
  return `${bugReportFormUrl}?${params.toString()}`
}

/** Correo a la escuela para mandar una captura de pantalla. */
export function screenshotMailto() {
  if (import.meta.env.MODE === 'demo') return './formularios/enviar-captura.html'
  return `mailto:${schoolEmail}?subject=${encodeURIComponent('Captura de un fallo')}`
}
