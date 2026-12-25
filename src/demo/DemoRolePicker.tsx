import { useState } from 'react'
import { currentLanguage } from '../i18n/i18n'
import { demoRole, setDemoRole, type DemoRole } from './demoApi'

// Los textos de la demo van aquí en los dos idiomas: no son de la app y no tienen que estar en su diccionario.
const texts = {
  es: {
    title: 'Demo · entrar como', group: 'Perfil de la demo',
    note: 'Datos inventados: el correo y la contraseña ya están puestos. Para cambiar de perfil, cierra sesión.',
    roles: { USER: ['Alumna wushu', 'Con cinturón, formas y optativas'], NOWUSHU: ['Alumno no wushu', 'Sin cinturón; hay clases que no ve completas'], INSTRUCTOR: ['Instructor', 'Sus clases y sus alumnos'], ADMIN: ['Admin', 'La escuela y su gestión'] },
  },
  ca: {
    title: 'Demo · entra com a', group: 'Perfil de la demo',
    note: 'Dades inventades: el correu i la contrasenya ja hi són. Per canviar de perfil, tanca la sessió.',
    roles: { USER: ['Alumna wushu', 'Amb cinturó, formes i optatives'], NOWUSHU: ['Alumne no wushu', 'Sense cinturó; hi ha classes que no veu senceres'], INSTRUCTOR: ['Instructor', 'Les seves classes i els seus alumnes'], ADMIN: ['Admin', 'L’escola i la seva gestió'] },
  },
} as const
const order: DemoRole[] = ['USER', 'NOWUSHU', 'INSTRUCTOR', 'ADMIN']

/** Solo en la demo: elegir con qué perfil se entra. Para cambiarlo, cerrar sesión y volver aquí. */
export default function DemoRolePicker() {
  const [role, setRole] = useState<DemoRole>(demoRole())
  const text = texts[currentLanguage()]
  return (
    <div className="mt-6 grid gap-2 rounded-soft border border-gold/60 bg-gold/15 p-3" translate="no">
      <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">{text.title}</p>
      <div className="grid grid-cols-2 gap-1 rounded-panel border border-line bg-white p-1" role="radiogroup" aria-label={text.group}>
        {order.map((value) => (
          <button
            key={value}
            className={`min-h-10 whitespace-nowrap rounded-full px-1 text-[0.8rem] font-bold ${role === value ? 'bg-red text-white' : 'text-muted'}`}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => { setRole(value); setDemoRole(value) }}
          >
            {text.roles[value][0]}
          </button>
        ))}
      </div>
      <p className="m-0 text-xs text-muted"><strong className="text-ink">{text.roles[role][1]}.</strong> {text.note}</p>
    </div>
  )
}
