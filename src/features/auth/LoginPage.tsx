import { InstallPrompt } from '../install/InstallPrompt'
import type { FormEvent } from 'react'
import { lazy, Suspense, useState } from 'react'
import { useAuth } from './useAuth'
import { forgotPasswordFormUrl, newAccountFormUrl } from './accountLinks'
import { currentLanguage, saveLanguagePreference } from '../../i18n/i18n'
import { PasswordInput } from '../../components/PasswordInput'

// Solo en la demo estática (npm run build:demo): selector de perfil y cualquier correo vale.
// En la web normal esto desaparece del build.
const demo = import.meta.env.MODE === 'demo'
const DemoRolePicker = demo ? lazy(() => import('../../demo/DemoRolePicker')) : null

export function LoginPage() {
  const { login } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError(null)
    setIsSubmitting(true)

    try {
      await login(String(formData.get('email')), String(formData.get('password')))
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'No se ha podido iniciar sesión.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="w-full max-w-md rounded-panel border border-line bg-paper/90 p-7 shadow-panel">
        <div className="flex items-center gap-4">
          <img className="size-16 object-contain" src={`${import.meta.env.BASE_URL}logo-instituto-wushu.png`} alt="Instituto de Wushu de Barcelona" />
          <div>
            <h1 className="m-0 text-2xl font-bold text-ink">Instituto de Wushu</h1>
          </div>
        </div>

        {DemoRolePicker ? <Suspense fallback={null}><DemoRolePicker /></Suspense> : null}

        <form className={`${demo ? 'mt-5' : 'mt-8'} grid gap-5`} onSubmit={handleSubmit} noValidate={demo}>
          <label className="grid gap-2 text-sm font-bold text-muted">
            Correo electrónico
            <input className="min-h-12 rounded-soft border border-line bg-white px-3 text-ink" name="email" type="email" autoComplete="email" required defaultValue={demo ? 'demo@demo.es' : undefined} />
          </label>
          <label className="grid gap-2 text-sm font-bold text-muted">
            Contraseña
            <PasswordInput className="min-h-12 rounded-soft border border-line bg-white px-3 text-ink" name="password" visibilityLabel="contraseña" autoComplete="current-password" required defaultValue={demo ? 'demo' : undefined} />
          </label>
          {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark">{error}</p> : null}
          <button className="min-h-12 rounded-full bg-red px-5 font-bold text-white hover:bg-red-dark disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Accediendo…' : 'Iniciar sesión'}
          </button>
        </form>
        <InstallPrompt className="mt-5" />
        {!demo && (forgotPasswordFormUrl || newAccountFormUrl) ? (
          <nav className="mt-6 grid gap-2 text-center text-sm" aria-label="Ayuda con la cuenta">
            {forgotPasswordFormUrl ? <a className="font-bold text-red underline-offset-4 hover:underline" href={forgotPasswordFormUrl} target="_blank" rel="noreferrer">¿Has olvidado la contraseña?</a> : null}
            {newAccountFormUrl ? <a className="text-muted underline-offset-4 hover:underline" href={newAccountFormUrl} target="_blank" rel="noreferrer">¿No tienes cuenta? Pídela aquí</a> : null}
          </nav>
        ) : null}
        {/* Idioma antes de entrar (después, en Ajustes). Cada idioma con su propio nombre; el catalán, primero. */}
        <div className="mt-5 flex justify-center gap-3 text-xs font-bold" translate="no" role="group" aria-label="Idioma">
          {([['ca', 'Català'], ['es', 'Castellano']] as const).map(([value, label]) => (
            <button key={value} className={`min-h-9 rounded-full px-3 ${currentLanguage() === value ? 'bg-ink/10 text-ink' : 'text-muted underline-offset-4 hover:underline'}`} type="button" aria-pressed={currentLanguage() === value} onClick={() => { if (currentLanguage() !== value) saveLanguagePreference(value) }}>{label}</button>
          ))}
        </div>
      </section>
    </main>
  )
}
