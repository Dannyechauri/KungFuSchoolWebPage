/**
 * Funcionalidades que existen en el código pero no se muestran en la v1.
 * Para volver a activarlas en local: VITE_FEATURE_PERFORMANCE=true en .env.local.
 */
export const features = {
  /** Registro de entrenamiento con testigos, confirmaciones, ranking mensual y logros. */
  performance: import.meta.env.VITE_FEATURE_PERFORMANCE === 'true',
  /**
   * Apuntarse a las clases («Apuntarme», «No puedo ir», plazas, quién viene y contadores).
   * Oculto en la v1: cada alumno paga clases distintas y aún no hay categorías; de momento solo se
   * ven las clases. Las inscripciones guardadas no se tocan. Activar: VITE_FEATURE_PARTICIPATION=true.
   */
  participation: import.meta.env.VITE_FEATURE_PARTICIPATION === 'true' || import.meta.env.MODE === 'demo',
}
