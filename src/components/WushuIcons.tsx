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

/** Bagua: el yin-yang en el centro y los ocho trigramas alrededor. */
export function BaguaIcon(props: IconProps) {
  return <svg viewBox="-20 -20 40 40" aria-hidden="true" {...props}><g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><line x1="-4.20" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(0)"/><line x1="-5.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(0)"/><line x1="-6.00" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(0)"/><line x1="-4.20" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(45)"/><line x1="-5.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(45)"/><line x1="-6.00" y1="-16.40" x2="-1.10" y2="-16.40" transform="rotate(45)"/><line x1="1.10" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(45)"/><line x1="-4.20" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(90)"/><line x1="-5.10" y1="-13.80" x2="-1.10" y2="-13.80" transform="rotate(90)"/><line x1="1.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(90)"/><line x1="-6.00" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(90)"/><line x1="-4.20" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(135)"/><line x1="-5.10" y1="-13.80" x2="-1.10" y2="-13.80" transform="rotate(135)"/><line x1="1.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(135)"/><line x1="-6.00" y1="-16.40" x2="-1.10" y2="-16.40" transform="rotate(135)"/><line x1="1.10" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(135)"/><line x1="-4.20" y1="-11.20" x2="-1.10" y2="-11.20" transform="rotate(180)"/><line x1="1.10" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(180)"/><line x1="-5.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(180)"/><line x1="-6.00" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(180)"/><line x1="-4.20" y1="-11.20" x2="-1.10" y2="-11.20" transform="rotate(225)"/><line x1="1.10" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(225)"/><line x1="-5.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(225)"/><line x1="-6.00" y1="-16.40" x2="-1.10" y2="-16.40" transform="rotate(225)"/><line x1="1.10" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(225)"/><line x1="-4.20" y1="-11.20" x2="-1.10" y2="-11.20" transform="rotate(270)"/><line x1="1.10" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(270)"/><line x1="-5.10" y1="-13.80" x2="-1.10" y2="-13.80" transform="rotate(270)"/><line x1="1.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(270)"/><line x1="-6.00" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(270)"/><line x1="-4.20" y1="-11.20" x2="-1.10" y2="-11.20" transform="rotate(315)"/><line x1="1.10" y1="-11.20" x2="4.20" y2="-11.20" transform="rotate(315)"/><line x1="-5.10" y1="-13.80" x2="-1.10" y2="-13.80" transform="rotate(315)"/><line x1="1.10" y1="-13.80" x2="5.10" y2="-13.80" transform="rotate(315)"/><line x1="-6.00" y1="-16.40" x2="-1.10" y2="-16.40" transform="rotate(315)"/><line x1="1.10" y1="-16.40" x2="6.00" y2="-16.40" transform="rotate(315)"/></g><circle r="7.2" fill="none" stroke="currentColor" strokeWidth="1.3"/><path d="M0,-7.2 A7.2,7.2 0 0,1 0,7.2 A3.6,3.6 0 0,1 0,0 A3.6,3.6 0 0,0 0,-7.2Z" fill="currentColor"/><circle cy="-3.6" r="1.1" fill="currentColor"/><circle cy="3.6" r="1.1" fill="none" stroke="currentColor" strokeWidth="1"/></svg>
}
