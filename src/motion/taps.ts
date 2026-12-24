const lock = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#251915"/><path d="M14.5 18v-3.4a5.5 5.5 0 0 1 11 0V18" fill="none" stroke="#c99a3a" stroke-width="2.4"/><rect x="11.5" y="18" width="17" height="11.5" rx="2.4" fill="#c99a3a"/><path d="M20 22.2v3.2" stroke="#251915" stroke-width="2.2" stroke-linecap="round"/></svg>'
const touchable = 'button, a[href], summary, select, label:has(input), [role="button"], [data-blocked]'

/**
 * Respuesta al toque en toda la app, con un solo oyente: lo tocado se hunde un poco. Lo marcado con
 * data-blocked (se ve, pero no se puede abrir) enseña un candado sobre el dedo. Devuelve cómo quitarlo.
 */
export function listenTaps(root: Document | HTMLElement) {
  const onDown = (event: Event) => {
    const { clientX, clientY, target, button } = event as PointerEvent
    const element = target instanceof Element ? target.closest<HTMLElement>(touchable) : null
    if (!element || button > 0) return
    if (!element.closest('[data-blocked]')) {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) element.animate({ transform: ['none', 'scale(0.955)', 'none'] }, { duration: 230, easing: 'ease-out' })
      return
    }
    const mark = document.createElement('span')
    mark.className = 'mo-lock'
    mark.innerHTML = lock
    Object.assign(mark.style, { left: `${clientX}px`, top: `${clientY}px` })
    document.body.append(mark)
    window.setTimeout(() => mark.remove(), 1000)
  }
  root.addEventListener('pointerdown', onDown, { passive: true })
  return () => root.removeEventListener('pointerdown', onDown)
}
