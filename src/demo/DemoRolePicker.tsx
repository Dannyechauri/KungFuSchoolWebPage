import { useState } from 'react'
import { SelectField } from '../components/SelectField'
import { currentLanguage } from '../i18n/i18n'
import { demoRole, setDemoRole, type DemoRole } from './demoApi'

// Los textos de la demo van aquí en los dos idiomas: no son de la app y no tienen que estar en su diccionario.
const texts = {
  es: { title: 'Demo: entrar como', roles: { USER: 'Alumna wushu', NOWUSHU: 'Alumno no wushu', INSTRUCTOR: 'Instructor', ADMIN: 'Admin' } },
  ca: { title: 'Demo: entra com a', roles: { USER: 'Alumna wushu', NOWUSHU: 'Alumne no wushu', INSTRUCTOR: 'Instructor', ADMIN: 'Admin' } },
} as const
const order: DemoRole[] = ['USER', 'NOWUSHU', 'INSTRUCTOR', 'ADMIN']

/** Solo en la demo: elegir con qué perfil se entra, como un campo más. Para cambiarlo, cerrar sesión y volver aquí. */
export default function DemoRolePicker() {
  const [role, setRole] = useState<DemoRole>(demoRole())
  const text = texts[currentLanguage()]
  return (
    <label className="mt-8 grid gap-2 text-sm font-bold text-muted" translate="no">
      {text.title}
      <SelectField
        className="min-h-12 border-gold! bg-gold/15! text-base"
        value={role}
        onChange={(event) => { const next = event.target.value as DemoRole; setRole(next); setDemoRole(next) }}
      >
        {order.map((value) => <option key={value} value={value}>{text.roles[value]}</option>)}
      </SelectField>
    </label>
  )
}
