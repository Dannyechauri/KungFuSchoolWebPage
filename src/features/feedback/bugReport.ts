import { version } from '../../../package.json'
import { isInstalledApp, schoolEmail } from '../auth/accountLinks'

// Avisar de un fallo (ticket P #15): tercer formulario de Google de la escuela. Se abre con la pantalla
// y el dispositivo ya rellenados; las capturas se mandan por correo (subir archivos a un formulario de
// Google obliga a iniciar sesión con Google).
export const bugReportFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSeBvW0qq83Aazqiexc-lu1rZ-jGiIG6eG7B6lce6vVEypPfwQ/viewform'
const ENTRY_SCREEN = 'entry.1991004318'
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

const SCREENS: [RegExp, string][] = [
  [/^\/$/u, 'Hoy / Inicio'],
  [/^\/calendario\/gestionar/u, 'Programar clases'],
  [/^\/calendario/u, 'Calendario'],
  [/^\/actividades/u, 'Actividades'],
  [/^\/enciclopedia/u, 'Enciclopedia'],
  [/^\/mi-desempeno/u, 'Mi rendimiento'],
  [/^\/mi-ficha/u, 'Mi ficha'],
  [/^\/datos/u, 'Modo avanzado (Datos)'],
  [/^\/alumnos\/\d+/u, 'Alumnos (ficha)'],
  [/^\/alumnos/u, 'Alumnos'],
  [/^\/gestion\/alumnos\/\d+/u, 'Gestión › Alumnos (ficha)'],
  [/^\/gestion\/alumnos/u, 'Gestión › Alumnos'],
  [/^\/gestion\/instructores/u, 'Gestión › Instructores'],
  [/^\/gestion\/cursos/u, 'Gestión › Cursos'],
  [/^\/gestion\/grados/u, 'Gestión › Grados y formas'],
  [/^\/gestion\/salas/u, 'Gestión › Salas'],
  [/^\/gestion/u, 'Gestión'],
]

/** Nombre de la pantalla como se ve en la app (p. ej. «/» → «Hoy / Inicio»); si no se conoce, la dirección. */
export function screenName(pathname: string) {
  return SCREENS.find(([pattern]) => pattern.test(pathname))?.[1] ?? pathname
}

/** Enlace al formulario con la pantalla actual y el dispositivo ya puestos. */
export function bugReportUrl(pathname: string) {
  const params = new URLSearchParams({ usp: 'pp_url', [ENTRY_SCREEN]: screenName(pathname), [ENTRY_DEVICE]: deviceSummary() })
  return `${bugReportFormUrl}?${params.toString()}`
}

/** Correo a la escuela para mandar una captura de pantalla. */
export function screenshotMailto(pathname: string) {
  return `mailto:${schoolEmail}?subject=${encodeURIComponent(`Captura de un fallo (${screenName(pathname)})`)}`
}
