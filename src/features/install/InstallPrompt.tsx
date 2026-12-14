import { useEffect, useState } from 'react'
import { isInstalledApp } from '../auth/accountLinks'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export type InstallPlatform = 'ios' | 'android' | 'mac-safari' | 'other'

// Chrome, Edge y Samsung (Android y ordenador) avisan una sola vez, al cargar, de que la web se puede
// instalar: se guarda el aviso para ofrecer nuestro propio botón «Instalar app».
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferred = event as InstallEvent
    listeners.forEach((listener) => listener())
  })
}

export function installPlatform(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = window.navigator): InstallPlatform {
  const ua = nav.userAgent
  // El iPad moderno se presenta como un Mac, pero con pantalla táctil.
  if (/iPhone|iPad|iPod/u.test(ua) || (/Macintosh/u.test(ua) && nav.maxTouchPoints > 1)) return 'ios'
  if (/Android/u.test(ua)) return 'android'
  if (/Macintosh/u.test(ua) && /Safari/u.test(ua) && !/Chrome|Chromium|Edg|Firefox/u.test(ua)) return 'mac-safari'
  return 'other'
}

const DISMISSED_KEY = 'wushu-instalar-cerrado'

function ShareIcon() {
  return (
    <svg className="inline size-4 -translate-y-0.5 align-middle text-[#007aff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Compartir">
      <path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  )
}

/**
 * Aviso para instalar la app (en el login y en Hoy). Se adapta al dispositivo: botón propio donde el
 * navegador lo permite (Android/Chrome/Edge) y pasos con iconos en iPhone/iPad y Safari del Mac.
 * No sale si ya se usa instalada, en navegadores sin forma de instalar, ni tras cerrarlo con la ✕.
 */
export function InstallPrompt({ className = '' }: { className?: string }) {
  const [, setTick] = useState(0)
  const [dismissed, setDismissed] = useState(() => {
    try { return window.localStorage.getItem(DISMISSED_KEY) === '1' } catch { return false }
  })
  useEffect(() => {
    const update = () => setTick((value) => value + 1)
    listeners.add(update)
    return () => { listeners.delete(update) }
  }, [])

  if (dismissed || isInstalledApp()) return null
  const platform = installPlatform()
  const canPrompt = deferred !== null
  if (!canPrompt && platform === 'other') return null

  function dismiss() {
    try { window.localStorage.setItem(DISMISSED_KEY, '1') } catch { /* sin guardar: solo se cierra ahora */ }
    setDismissed(true)
  }

  async function install() {
    const event = deferred
    if (!event) return
    await event.prompt()
    const { outcome } = await event.userChoice
    deferred = null
    if (outcome === 'accepted') dismiss()
    else setTick((value) => value + 1)
  }

  return (
    <aside className={`relative rounded-panel border border-line bg-paper p-4 pr-11 text-sm text-ink ${className}`} aria-label="Instalar la app">
      <button className="absolute top-2 right-2 grid size-8 place-items-center rounded-full text-base font-bold text-muted hover:bg-line/60" type="button" onClick={dismiss} aria-label="No mostrar más">✕</button>
      <strong className="block text-base">Instala la app en tu {platform === 'mac-safari' || (platform === 'other' && canPrompt) ? 'ordenador' : 'móvil'}</strong>
      <span className="mt-0.5 block text-muted">Se abre a pantalla completa y mantiene la sesión más tiempo.</span>
      {canPrompt ? (
        <button className="mt-3 min-h-11 rounded-full bg-red px-5 font-bold text-white" type="button" onClick={() => void install()}>Instalar app</button>
      ) : platform === 'ios' ? (
        <ol className="m-0 mt-3 grid list-decimal gap-1 pl-5">
          <li>Toca Compartir <ShareIcon /> (en Safari, abajo; en Chrome, arriba a la derecha).</li>
          <li>Baja y elige «Añadir a pantalla de inicio».</li>
          <li>Toca «Añadir». La app aparece con el logo de la escuela.</li>
        </ol>
      ) : platform === 'android' ? (
        <ol className="m-0 mt-3 grid list-decimal gap-1 pl-5">
          <li>Toca el menú <strong aria-label="menú">⋮</strong> del navegador (arriba a la derecha).</li>
          <li>Elige «Instalar aplicación» o «Añadir a pantalla de inicio».</li>
        </ol>
      ) : (
        <p className="m-0 mt-3">En Safari: menú <strong>Archivo</strong> → «Añadir al Dock».</p>
      )}
    </aside>
  )
}
