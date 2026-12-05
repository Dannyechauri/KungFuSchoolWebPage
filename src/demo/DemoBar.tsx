import { demoRole, isDemoLoggedIn, switchDemoRole, type DemoRole } from './demoApi'

const roles: { value: DemoRole; label: string }[] = [
  { value: 'USER', label: 'Alumno' },
  { value: 'INSTRUCTOR', label: 'Instructor' },
  { value: 'ADMIN', label: 'Admin' },
]

/** Barra fina de la demo: avisa de que es una demo y deja ver la app como alumno, instructor o admin. */
export function DemoBar() {
  const current = demoRole()
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-gold px-3 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 text-xs font-bold text-ink">
      <span>Demo con datos inventados{isDemoLoggedIn() ? '' : ' · entra con cualquier correo (p. ej. demo@demo.es) y contraseña'}</span>
      <span className="flex items-center gap-1" role="group" aria-label="Ver la demo como">
        Ver como:
        {roles.map((role) => (
          <button
            key={role.value}
            className={`min-h-7 rounded-full px-2.5 ${current === role.value ? 'bg-ink text-cream' : 'bg-white/60 text-ink'}`}
            type="button"
            aria-pressed={current === role.value}
            onClick={() => { if (role.value !== current) switchDemoRole(role.value) }}
          >
            {role.label}
          </button>
        ))}
      </span>
    </div>
  )
}
