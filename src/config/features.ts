/**
 * Funcionalidades que existen en el código pero no se muestran en la v1.
 * Para volver a activarlas en local: VITE_FEATURE_PERFORMANCE=true en .env.local.
 */
export const features = {
  /** Registro de entrenamiento con testigos, confirmaciones, ranking mensual y logros. */
  performance: import.meta.env.VITE_FEATURE_PERFORMANCE === 'true',
}
