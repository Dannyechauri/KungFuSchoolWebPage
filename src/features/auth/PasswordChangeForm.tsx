import { useState, type FormEvent } from 'react'
import { KeyIcon } from '../../components/WushuIcons'
import { apiRequest } from '../../api/client'
import { PasswordInput } from '../../components/PasswordInput'

export function PasswordChangeForm({ onPasswordChanged }: { onPasswordChanged?: () => Promise<void> }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const currentPassword = String(data.get('currentPassword'))
    const newPassword = String(data.get('newPassword'))
    const confirmation = String(data.get('confirmation'))

    setError(null)
    setNotice(null)
    if (newPassword !== confirmation) {
      setError('La nueva contraseña y su confirmación no coinciden.')
      return
    }

    setSaving(true)
    let changedPassword = false
    try {
      await apiRequest('/api/me/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      form.reset()
      setNotice('Tu contraseña se ha cambiado correctamente.')
      changedPassword = true
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setSaving(false)
    }
    if (changedPassword) await onPasswordChanged?.().catch(() => window.location.reload())
  }

  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-base font-bold text-ink">
        <span className="grid size-9 shrink-0 place-items-center rounded-soft bg-canvas text-red" aria-hidden="true"><KeyIcon className="size-5" /></span>
        <span className="flex-1">Cambiar contraseña</span>
        <span className="text-xl leading-none text-muted transition-transform group-open:rotate-90" aria-hidden="true">›</span>
      </summary>
      <form className="mt-1 mb-3 grid gap-3 pl-12" onSubmit={(event) => void submit(event)}>
        <label className="grid gap-1.5 text-xs font-bold text-muted">
          Contraseña actual
          <PasswordInput className="min-h-10 rounded-soft border border-line bg-white px-3 text-base text-ink" name="currentPassword" visibilityLabel="contraseña actual" autoComplete="current-password" required />
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-muted">
          Nueva contraseña
          <PasswordInput className="min-h-10 rounded-soft border border-line bg-white px-3 text-base text-ink" name="newPassword" visibilityLabel="nueva contraseña" autoComplete="new-password" minLength={8} required />
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-muted">
          Confirmar nueva contraseña
          <PasswordInput className="min-h-10 rounded-soft border border-line bg-white px-3 text-base text-ink" name="confirmation" visibilityLabel="confirmación de contraseña" autoComplete="new-password" minLength={8} required />
        </label>
        {error ? <p className="m-0 text-xs font-bold text-red-dark" role="alert">{error}</p> : null}
        {notice ? <p className="m-0 text-xs font-bold text-green-800" role="status">{notice}</p> : null}
        <button className="min-h-11 rounded-full bg-red px-4 text-sm font-bold text-white hover:bg-red-dark disabled:opacity-60" type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </details>
  )
}