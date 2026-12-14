import { useState } from 'react'
import { demoRole, setDemoRole, type DemoRole } from './demoApi'

const roles: { value: DemoRole; label: string; hint: string }[] = [
  { value: 'USER', label: 'Alumno', hint: 'Hoy, calendario y tu ficha' },
  { value: 'INSTRUCTOR', label: 'Instructor', hint: 'Tus clases y tus alumnos' },
  { value: 'ADMIN', label: 'Admin', hint: 'La escuela y su gestión' },
]

/** Solo en la demo: elegir con qué perfil se entra. Para cambiarlo, cerrar sesión y volver aquí. */
export default function DemoRolePicker() {
  const [role, setRole] = useState<DemoRole>(demoRole())
  const current = roles.find((item) => item.value === role)!
  return (
    <div className="mt-6 grid gap-2 rounded-soft border border-gold/60 bg-gold/15 p-3">
      <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Demo · entrar como</p>
      <div className="grid grid-cols-3 gap-1 rounded-full border border-line bg-white p-1" role="radiogroup" aria-label="Perfil de la demo">
        {roles.map((item) => (
          <button
            key={item.value}
            className={`min-h-10 rounded-full text-sm font-bold ${role === item.value ? 'bg-red text-white' : 'text-muted'}`}
            type="button"
            role="radio"
            aria-checked={role === item.value}
            onClick={() => { setRole(item.value); setDemoRole(item.value) }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="m-0 text-xs text-muted">{current.hint}. Datos inventados: escribe lo que quieras y entra. Para cambiar de perfil, cierra sesión.</p>
    </div>
  )
}
