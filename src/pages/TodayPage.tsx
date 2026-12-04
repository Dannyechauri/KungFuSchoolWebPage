import { useAuth } from '../features/auth/useAuth'

const dateFormatter = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

/** «Hoy»: lo primero que ven alumnos e instructores al abrir la app (ticket A). */
export function TodayPage() {
  const { user } = useAuth()
  const firstName = (user?.displayName ?? '').split(/\s+/u)[0] ?? ''
  const today = dateFormatter.format(new Date())

  return (
    <section className="grid max-w-2xl gap-5">
      <div>
        <h1 className="m-0 text-3xl font-bold tracking-tight text-ink">Hola{firstName ? `, ${firstName}` : ''}</h1>
        <p className="m-0 mt-1 text-muted first-letter:uppercase">{today}</p>
      </div>
    </section>
  )
}
