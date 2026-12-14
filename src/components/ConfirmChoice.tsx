// Pregunta de confirmación en el sitio, sin ventanas emergentes (ticket R). Se usa en las decisiones
// que un toque por error puede estropear: apuntarse, aceptar o rechazar, quitar…
type Props = {
  question: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
  /** Botón de confirmar en rojo lleno (apuntarse) o con borde (decir que no vas). */
  tone?: 'join' | 'leave'
  compact?: boolean
}

export function ConfirmChoice({ question, confirmLabel, onConfirm, onCancel, busy = false, tone = 'join', compact = false }: Props) {
  const size = compact ? 'min-h-9 px-3 text-xs' : 'min-h-10 px-4 text-sm'
  const confirmClass = tone === 'join' ? 'bg-red text-white' : 'border border-line bg-white text-red-dark'
  return (
    <div className="grid w-full gap-2 rounded-soft bg-gold/15 p-3" role="group" aria-label="Confirmar">
      <p className="m-0 text-sm font-bold text-ink">{question}</p>
      <div className="flex flex-wrap gap-2">
        <button className={`${size} rounded-full font-bold disabled:opacity-50 ${confirmClass}`} type="button" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        <button className={`${size} rounded-full font-bold text-muted`} type="button" disabled={busy} onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}
