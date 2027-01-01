import { BeltMark } from './BeltMark'

function initials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('es') ?? '').join('')
}

/** La marca grande de una ficha: su cinturón o, si no tiene, un círculo claro con sus iniciales, que no parezca un cinturón. */
export function PersonMark({ name, belt }: { name: string; belt: { color: string | null | undefined } | null | undefined }) {
  if (belt) return <BeltMark color={belt.color} className="size-14 ring-4 ring-line" />
  return <span className="grid size-14 shrink-0 place-items-center rounded-full border-4 border-line bg-white text-lg font-bold text-muted" aria-hidden="true">{initials(name)}</span>
}
