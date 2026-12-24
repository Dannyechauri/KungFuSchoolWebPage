import { schoolEmail } from '../auth/accountLinks'
import { BugIcon } from '../feedback/BugIcon'
import { bugReportUrl, screenshotMailto } from '../feedback/bugReport'
import { RoleBadge } from '../auth/RoleBadge'
import type { WebRole } from '../auth/authContext'
import { useState, type ReactNode } from 'react'
import { InstallIcon, LogoutIcon, MailIcon, PhoneIcon } from '../../components/WushuIcons'
import { Sheet } from '../../components/Sheet'
import { version } from '../../../package.json'
import { PasswordChangeForm } from '../auth/PasswordChangeForm'
import { ConfirmChoice } from '../../components/ConfirmChoice'
import { readLanguagePreference, saveLanguagePreference, type LanguagePreference } from '../../i18n/i18n'
import { readThemePreference, saveThemePreference, type ThemePreference } from '../../theme/theme'

// Contacto: teléfono de la escuela y correo de la app (ticket D; lo gestiona la escuela).
export const schoolPhone = '+34 93 453 67 88'
export { schoolEmail }

function Row({ icon, title, detail, href, children }: { icon: ReactNode; title: string; detail?: string; href?: string; children?: ReactNode }) {
  const content = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-soft bg-canvas text-red [&>svg]:size-5" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-ink">{title}</span>
        {detail ? <span className="block truncate text-sm text-muted">{detail}</span> : null}
      </span>
      {children}
    </>
  )
  return href
    ? <a className="flex min-h-14 items-center gap-3 no-underline" href={href}>{content}<span className="text-xl leading-none text-muted" aria-hidden="true">›</span></a>
    : <div className="flex min-h-14 items-center gap-3">{content}</div>
}

const themeOptions: [ThemePreference, string][] = [['system', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']]

/** Tema de la app: «Automático» sigue al móvil; se guarda en este dispositivo y se aplica al momento. */
function ThemeChoice() {
  const [preference, setPreference] = useState(readThemePreference)
  return (
    <div className="grid gap-2 py-3" role="group" aria-labelledby="theme-choice-title">
      <span id="theme-choice-title" className="text-base font-bold text-ink">Tema</span>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-canvas p-1">
        {themeOptions.map(([value, label]) => (
          <button
            key={value}
            className={`min-h-10 rounded-full text-sm font-bold ${preference === value ? 'bg-red text-white' : 'text-muted'}`}
            type="button"
            aria-pressed={preference === value}
            onClick={() => { saveThemePreference(value); setPreference(value) }}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="text-xs text-muted">«Automático» sigue el modo claro u oscuro del móvil.</span>
    </div>
  )
}

// Los nombres de los idiomas se escriben en su propio idioma y no se traducen. El catalán, primero.
const languageOptions: [LanguagePreference, string, boolean][] = [['ca', 'Català', true], ['es', 'Castellano', true], ['system', 'Automático', false]]

/**
 * Idioma de la app: «Automático» usa el del móvil. Cambiarlo recarga la app entera, así que antes se
 * pregunta para que no parezca un fallo (en la pantalla de entrada se cambia directamente).
 */
export function LanguageChoice() {
  const preference = readLanguagePreference()
  const [pending, setPending] = useState<LanguagePreference | null>(null)
  return (
    <div className="grid gap-2 py-3" role="group" aria-labelledby="language-choice-title">
      <span id="language-choice-title" className="text-base font-bold text-ink">Idioma</span>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-canvas p-1">
        {languageOptions.map(([value, label, ownName]) => (
          <button
            key={value}
            className={`min-h-10 rounded-full text-sm font-bold ${preference === value ? 'bg-red text-white' : 'text-muted'} ${pending === value ? 'ring-2 ring-gold' : ''}`}
            type="button"
            aria-pressed={preference === value}
            translate={ownName ? 'no' : undefined}
            onClick={() => setPending(preference === value ? null : value)}
          >
            {label}
          </button>
        ))}
      </div>
      {pending ? (
        <ConfirmChoice
          question="Para cambiar el idioma, la app se volverá a abrir. ¿Cambiar ahora?"
          confirmLabel="Sí, cambiar"
          onConfirm={() => saveLanguagePreference(pending)}
          onCancel={() => setPending(null)}
        />
      ) : <span className="text-xs text-muted">«Automático» usa el idioma del móvil.</span>}
    </div>
  )
}

/** Ajustes (ticket C3): en el móvil, con la rueda de arriba; en el ordenador, con la tarjeta de abajo del menú. */
export function SettingsSheet({ name, role, onClose, onLogout }: { name: string; role?: WebRole; onClose: () => void; onLogout: () => Promise<void> }) {
  return (
    <Sheet
      title="Ajustes"
      onClose={onClose}
      // Fijo abajo: en un móvil pequeño quedaba escondido al final de la lista.
      footer={(
        <button className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white text-base font-bold text-red-dark" type="button" onClick={() => void onLogout()}>
          <LogoutIcon className="size-5" />Cerrar sesión
        </button>
      )}
    >
      <p className="m-0 flex items-center gap-2 text-sm text-muted">{name}<RoleBadge role={role} /></p>
      <div className="grid divide-y divide-line">
        <ThemeChoice />
        <LanguageChoice />
        <PasswordChangeForm onPasswordChanged={onLogout} />
        <details className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-soft bg-canvas text-red" aria-hidden="true"><InstallIcon className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-base font-bold text-ink">Instalar la app en el móvil</span><span className="block text-sm text-muted">iPhone y Android, paso a paso</span></span>
            <span className="text-xl leading-none text-muted transition-transform group-open:rotate-90" aria-hidden="true">›</span>
          </summary>
          <div className="mb-3 grid gap-2 pl-12 text-sm text-ink">
            <p className="m-0"><strong>iPhone (Safari o Chrome):</strong> toca Compartir (el cuadrado con la flecha; en Safari abajo, en Chrome arriba a la derecha) y luego «Añadir a pantalla de inicio».</p>
            <p className="m-0"><strong>Android (Chrome):</strong> toca el menú ⋮ y luego «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
            <p className="m-0 text-muted">Se abrirá a pantalla completa, como una app más.</p>
          </div>
        </details>
        <Row icon={<PhoneIcon />} title="Llamar a la escuela" detail={schoolPhone} href={`tel:${schoolPhone.replace(/\s/gu, '')}`} />
        <Row icon={<MailIcon />} title="Escribir a la escuela" detail={schoolEmail} href={`mailto:${schoolEmail}`} />
        <div className="grid py-1">
          <a className="flex min-h-14 items-center gap-3 no-underline" href={bugReportUrl()} target="_blank" rel="noreferrer">
            <span className="grid size-9 shrink-0 place-items-center rounded-soft bg-canvas text-red" aria-hidden="true"><BugIcon /></span>
            <span className="min-w-0 flex-1"><span className="block text-base font-bold text-ink">Avisar de un fallo</span><span className="block text-sm text-muted">Cuéntanos qué ha pasado; el móvil se pone solo</span></span>
            <span className="text-xl leading-none text-muted" aria-hidden="true">›</span>
          </a>
          <a className="mb-2 pl-12 text-sm font-bold text-red-dark underline" href={screenshotMailto()}>¿Tienes una captura? Envíala por correo</a>
        </div>
      </div>
      <p className="m-0 pb-2 text-center text-xs text-muted">Versión {version} · Instituto de Wushu de Barcelona</p>
    </Sheet>
  )
}
