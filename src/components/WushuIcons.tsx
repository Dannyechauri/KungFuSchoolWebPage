import type { SVGProps } from 'react'

// Símbolos del menú con aire de wushu (ticket C3). Dibujados a mano, sin texto chino:
// luna (calendario lunar), espadas jian (actividades), bagua (Hoy / Inicio), pergamino (enciclopedia),
// cinturón con nudo (mi ficha), maestro y alumno, ábaco (gestión) y moneda china (ajustes).
type IconProps = SVGProps<SVGSVGElement>
const line = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function CalendarIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 9.5h16M8.5 3.5v4M15.5 3.5v4"/><path d="M13.6 12.2a3.1 3.1 0 1 0 0 5.6 2.5 2.5 0 1 1 0-5.6z" fill="currentColor" stroke="none"/></svg>
}

export function ActivitiesIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M4.5 4.5 15 15M13 17.5l4.5-4.5M16.2 16.2l3.3 3.3M19.5 4.5 9 15M6.5 13l4.5 4.5M7.8 16.2l-3.3 3.3"/></svg>
}

export function EncyclopediaIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M4.5 3.5v17M19.5 3.5v17" strokeWidth="2.8"/><path d="M4.5 6h15M4.5 18h15"/><path d="M9 9v6.5M12 9v6.5M15 9v4" strokeWidth="1.5"/></svg>
}

export function BeltIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><rect x="2" y="9" width="20" height="5" rx="1"/><rect x="9.3" y="7.3" width="5.4" height="8.4" rx="1.3" fill="currentColor" fillOpacity=".25"/><path d="M10.6 15.7 8.6 21.3M13.4 15.7l2 5.6"/></svg>
}

export function StudentsIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><circle cx="9" cy="8" r="2.6"/><path d="M4.3 19.5a4.7 4.7 0 0 1 9.4 0"/><circle cx="16.4" cy="9" r="2.1"/><path d="M14.4 14.4a3.8 3.8 0 0 1 5.6 3.3"/></svg>
}

export function AbacusIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.7} aria-hidden="true" {...props}><rect x="3" y="4.5" width="18" height="15" rx="1.6"/><path d="M3 9.6h18M7.5 4.5v15M12 4.5v15M16.5 4.5v15"/><g fill="currentColor" stroke="none"><circle cx="7.5" cy="7.1" r="1.35"/><circle cx="16.5" cy="7.1" r="1.35"/><circle cx="7.5" cy="12.3" r="1.35"/><circle cx="12" cy="12.3" r="1.35"/><circle cx="12" cy="15.2" r="1.35"/><circle cx="16.5" cy="16.9" r="1.35"/></g></svg>
}

export function SettingsIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.7} aria-hidden="true" {...props}><polygon points="10.27,1.95 13.73,1.95 13.77,4.20 16.27,5.23 17.89,3.67 20.33,6.11 18.77,7.73 19.80,10.23 22.05,10.27 22.05,13.73 19.80,13.77 18.77,16.27 20.33,17.89 17.89,20.33 16.27,18.77 13.77,19.80 13.73,22.05 10.27,22.05 10.23,19.80 7.73,18.77 6.11,20.33 3.67,17.89 5.23,16.27 4.20,13.77 1.95,13.73 1.95,10.27 4.20,10.23 5.23,7.73 3.67,6.11 6.11,3.67 7.73,5.23 10.23,4.20"/><circle cx="12" cy="12" r="5.6"/><rect x="9.9" y="9.9" width="4.2" height="4.2" rx=".4"/></svg>
}

// Bagua en la disposición del Cielo Anterior (Fu Xi): ☰ Cielo arriba y ☷ Tierra abajo, cada trigrama
// frente a su opuesto (☴/☳, ☵/☲, ☶/☱). Cada trigrama se escribe de la línea de abajo (la más cercana
// al centro) a la de arriba; 1 = línea entera (yang), 0 = partida (yin).
const trigrams: Array<[angle: number, lines: string]> = [
  [0, '111'], // ☰ Qian, Cielo
  [45, '011'], // ☴ Xun, Viento
  [90, '010'], // ☵ Kan, Agua
  [135, '001'], // ☶ Gen, Montaña
  [180, '000'], // ☷ Kun, Tierra
  [225, '100'], // ☳ Zhen, Trueno
  [270, '101'], // ☲ Li, Fuego
  [315, '110'], // ☱ Dui, Lago
]
const trigramLines = trigrams.flatMap(([angle, lines]) => [...lines].flatMap((line, index) => {
  const y = -(10.6 + index * 2.7)
  const half = 3.5 + index * 1.05
  const parts = line === '1' ? [[-half, half]] : [[-half, -1.1], [1.1, half]]
  return parts.map(([from, to]) => ({ key: `${angle}-${index}-${from}`, angle, y, from: from!, to: to! }))
}))

/**
 * Bagua: el taiji (yin-yang) en el centro, cada mitad con el punto del color contrario, y los ocho
 * trigramas alrededor. La parte «clara» es transparente: toma el color de fondo del botón.
 */
export function BaguaIcon(props: IconProps) {
  const r = 7
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden="true" {...props}>
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        {trigramLines.map((line) => <line key={line.key} x1={line.from} y1={line.y} x2={line.to} y2={line.y} transform={`rotate(${line.angle})`} />)}
      </g>
      <circle r={r} fill="none" stroke="currentColor" strokeWidth="1.2" />
      {/* Mitad oscura con su punto claro (agujero) y punto oscuro en la mitad clara. */}
      <path
        fillRule="evenodd"
        fill="currentColor"
        d={`M0,${-r} A${r},${r} 0 0,1 0,${r} A${r / 2},${r / 2} 0 0,1 0,0 A${r / 2},${r / 2} 0 0,0 0,${-r} Z M0,${r / 2 - 1.2} a1.2,1.2 0 1,0 0.001,0 Z`}
      />
      <circle cy={-r / 2} r="1.2" fill="currentColor" />
    </svg>
  )
}

// Iconos de dentro de las páginas (sin caracteres chinos).
export function KeyIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><circle cx="8" cy="12" r="3.6" /><path d="M11.6 12h8.9M17.2 12v3M20.2 12v2.4" /></></svg>
}
export function InstallIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M12 7.5v6.5M9.6 11.6 12 14l2.4-2.4M10.6 18.4h2.8" /></></svg>
}
export function PhoneIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M5 4.5h3.2l1.6 4-2 1.3a10.5 10.5 0 0 0 6.4 6.4l1.3-2 4 1.6v3.2a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.5z" /></svg>
}
export function MailIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.6 7.2 8.4 6 8.4-6" /></></svg>
}
export function LogoutIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M10 4.5H5.5v15H10M14.5 8l4 4-4 4M18.5 12H9" /></svg>
}
export function TeacherIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><circle cx="12" cy="7" r="3" /><path d="M5.5 20.5a6.5 6.5 0 0 1 13 0M8.2 15.2h7.6" /></></svg>
}
export function CoursesIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><path d="M9 7h11M9 12h11M9 17h11" /><g fill="currentColor" stroke="none"><circle cx="5" cy="7" r="1.3" /><circle cx="5" cy="12" r="1.3" /><circle cx="5" cy="17" r="1.3" /></g></></svg>
}
export function GateIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><path d="M2.5 8.2Q12 3.8 21.5 8.2" /><path d="M5.5 7.3v13.2M18.5 7.3v13.2M5.5 11.5h13M9.8 11.5v9M14.2 11.5v9" /></></svg>
}
export function TableIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15" /></></svg>
}
export function TreeIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><><path d="M12 20.5V11M12 11 7 6.5M12 11l5-4.5M12 11V5.6" /><g fill="currentColor" stroke="none"><circle cx="6.5" cy="5.5" r="1.8" /><circle cx="12" cy="4.4" r="1.8" /><circle cx="17.5" cy="5.5" r="1.8" /></g></></svg>
}
export function SwordIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M19 5 8 16M5.6 12.6l5.8 5.8M7.6 16.4 4.5 19.5" /></svg>
}
export function HeartIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
}
export function BreathIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" {...line} strokeWidth={1.8} aria-hidden="true" {...props}><path d="M3 9c3-3 6 3 9 0s6-3 9 0M3 15c3-3 6 3 9 0s6-3 9 0" /></svg>
}
