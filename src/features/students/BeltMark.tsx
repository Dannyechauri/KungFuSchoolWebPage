import { beltSwatch } from './belt'

/**
 * Marca del cinturón: un círculo de su color; el cinturón negro (cualquier dan, sea instructor o
 * no) es un yin-yang con la mitad negra y la otra del color del fondo.
 */
export function BeltMark({ color, className = '' }: { color: string | null | undefined; className?: string }) {
  const swatch = beltSwatch(color)
  if (swatch === '#1d1d1d') {
    return (
      <svg className={`shrink-0 rounded-full ${className}`} viewBox="0 0 100 100" aria-hidden="true" data-belt="negro">
        <circle cx="50" cy="50" r="46" fill="var(--color-paper)" stroke="#1d1d1d" strokeWidth="6" />
        <path d="M50 4 A46 46 0 0 1 50 96 A23 23 0 0 1 50 50 A23 23 0 0 0 50 4 Z" fill="#1d1d1d" />
        <circle cx="50" cy="27" r="7" fill="#1d1d1d" />
        <circle cx="50" cy="73" r="7" fill="var(--color-paper)" />
      </svg>
    )
  }
  return <span className={`shrink-0 rounded-full ${className}`} style={{ background: swatch ?? 'transparent' }} aria-hidden="true" />
}
