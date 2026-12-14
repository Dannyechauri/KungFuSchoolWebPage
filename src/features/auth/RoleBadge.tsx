import type { WebRole } from './authContext'

const roles: Record<WebRole, { label: string; className: string }> = {
  ADMIN: { label: 'Admin', className: 'bg-red text-white' },
  INSTRUCTOR: { label: 'Instructor', className: 'bg-gold text-ink' },
  USER: { label: 'Alumno', className: 'bg-line text-ink' },
}

/** Etiqueta con el tipo de cuenta, para saber siempre con qué cuenta se está (sobre todo el admin). */
export function RoleBadge({ role, className = '' }: { role: WebRole | undefined; className?: string }) {
  if (!role || !roles[role]) return null
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${roles[role].className} ${className}`}>{roles[role].label}</span>
}
