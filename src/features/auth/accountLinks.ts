// Cuentas y acceso (ticket D): las cuentas y las contraseñas nuevas se piden por un formulario
// de Google y las gestiona la escuela; no hay registro ni recuperación automática en la web.

/** Formularios de la escuela para pedir una cuenta o una contraseña nueva. Vacío = no se enseña el enlace. */
export const newAccountFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLScVG2IRJFMAv0lAHSys0ZseZZ0rewxfukVmGdGX4CAZL-dHIQ/viewform'
export const forgotPasswordFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLScN8tPk8123j2tod2gzzUPCnWMnsLu1_YoIkduKcTgWhVmsSQ/viewform'

/** Correo de la escuela (cuenta de la app). */
export const schoolEmail = 'appwushubarcelona@gmail.com'

/** La web abierta como app instalada (Android/ordenador o iPhone): la sesión dura más. */
export function isInstalledApp() {
  if (typeof window === 'undefined') return false
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true
}
