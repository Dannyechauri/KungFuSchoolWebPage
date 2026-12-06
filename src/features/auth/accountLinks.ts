// Cuentas y acceso (ticket D): las cuentas y las contraseñas nuevas se piden por un formulario
// de Google y las gestiona la escuela; no hay registro ni recuperación automática en la web.

/** Formulario para pedir una cuenta o una contraseña nueva. Vacío = no se enseñan los enlaces. */
export const accountFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSdX-MLkoXgkMt367YMRlwf6w8dgozvlytO33TrcosZaB2sH6Q/viewform'

/** La web abierta como app instalada (Android/ordenador o iPhone): la sesión dura más. */
export function isInstalledApp() {
  if (typeof window === 'undefined') return false
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true
}
