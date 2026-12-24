// Dibujos y efectos de las animaciones, sin depender de React (los usa también la página de comparación).
export type LoaderId = 'bagua' | 'abanico' | 'cinturones' | 'pincel' | 'farol' | 'abaco' | 'siluetas'
export type ChangeId = 'suave' | 'tinta' | 'biombo'
export type TapId = 'onda' | 'tinta' | 'sello' | 'hundir'
export type BlockedId = 'candado' | 'negar' | 'igual'
export type MotionChoice = { loader: LoaderId | 'seccion'; change: ChangeId; tap: TapId; blocked: BlockedId; minimum: number }

export const defaultChoice: MotionChoice = { loader: 'seccion', change: 'suave', tap: 'onda', blocked: 'candado', minimum: 800 }

const svg = (viewBox: string, body: string) => `<svg class="mo-loader" viewBox="${viewBox}" fill="none" aria-hidden="true">${body}</svg>`
const range = (count: number) => Array.from({ length: count }, (_, index) => index)

// El mismo bagua del menú: Cielo Anterior, cada trigrama de dentro (abajo) afuera (arriba).
const trigram = (lines: string) => [...lines].map((line, index) => {
  const y = -(10.6 + index * 2.7)
  const half = 3.5 + index * 1.05
  return line === '1' ? `M${-half} ${y}H${half}` : `M${-half} ${y}H-1.1M1.1 ${y}H${half}`
}).join('')
const bagua = svg('-20 -20 40 40', ['111', '011', '010', '001', '000', '100', '101', '110']
  .map((lines, index) => `<g transform="rotate(${index * 45})"><path class="mo-tri" style="--i:${index}" d="${trigram(lines)}" stroke-width="1.5" stroke-linecap="round"/></g>`).join('')
  + '<g class="mo-taiji"><circle r="7" fill="var(--mo-paper)" stroke="var(--mo-ink)" stroke-width="1.1"/><path fill="var(--mo-ink)" fill-rule="evenodd" d="M0-7A7 7 0 0 1 0 7A3.5 3.5 0 0 1 0 0A3.5 3.5 0 0 0 0-7ZM0 2.3a1.2 1.2 0 1 0 .001 0Z"/><circle cy="-3.5" r="1.2" fill="var(--mo-ink)"/></g>')

const abanico = svg('-32 -32 64 44', range(11)
  .map((index) => `<g class="mo-blade" style="--a:${(index - 5) * 14}deg"><path d="M-1-8L-3.9-28.6Q0-30.4 3.9-28.6L1-8Z" fill="var(--mo-red)" fill-opacity="${index % 2 ? 1 : 0.8}"/><path d="M-3.6-26.4Q0-28.2 3.6-26.4" stroke="var(--mo-gold)" stroke-width="1"/><path d="M0 0V-27.5" stroke="var(--mo-gold)" stroke-width=".9" stroke-linecap="round"/></g>`).join('')
  + '<circle r="2" fill="var(--mo-gold)"/><path d="M0 2v3.4M-1.5 10l1.5-4.6L1.5 10" stroke="var(--mo-red)" stroke-width="1" stroke-linecap="round"/>')

const beltColors = ['#fffdf8', '#f0c419', '#e67e22', '#2f8f4e', '#2563b0', '#7a4a24', '#1c1614', '#fffdf8']
const beltShape = 'M-20-4.5H20V4.5H-20ZM-5.2-6.6H5.2V6.6H-5.2ZM-4 5L-9.4 18.6L-4.4 20L.4 6ZM4 5L9.4 18.6L4.4 20L-.4 6Z'
let clips = 0
const cinturones = () => {
  const id = `mo-belt-${clips += 1}`
  return svg('-22 -14 44 40', `<clipPath id="${id}"><path d="${beltShape}"/></clipPath><g clip-path="url(#${id})"><g class="mo-belts">${beltColors.map((color, index) => `<rect x="${-20 + index * 40}" y="-10" width="40.3" height="34" fill="${color}"/>`).join('')}</g></g><g stroke="#251915" stroke-opacity=".55" stroke-width=".7" stroke-linejoin="round"><path d="M-5.2-4.5H-20V4.5H-5.2M5.2-4.5H20V4.5H5.2M-5.2-6.6H5.2V6.6H-5.2ZM-3.4 6.6L-9.4 18.6L-4.4 20L.2 6.6M3.4 6.6L9.4 18.6L4.4 20L-.2 6.6M-5.2-1.4L5.2 2.4"/></g>`)
}

const pincel = () => {
  const id = `mo-ink-${clips += 1}`
  return svg('-22 -22 44 44', `<mask id="${id}" maskUnits="userSpaceOnUse" x="-22" y="-22" width="44" height="44"><circle class="mo-brush" r="15" pathLength="100" stroke="#fff" stroke-width="13" transform="rotate(-62)"/></mask><g class="mo-ring"><g mask="url(#${id})"><path fill="var(--mo-ink)" fill-rule="evenodd" d="M0-18A18 18 0 1 0 .01-18ZM2-13.4A12.2 12.2 0 1 1 1.99-13.4Z"/><g stroke="var(--mo-paper)" stroke-width=".55" stroke-opacity=".7" stroke-linecap="round"><path d="M-10.6 11.6A15.8 15.8 0 0 0 9.5 12.4M-14.6 5.6A15.6 15.6 0 0 1-12.4-9.4M-16.2 1A16.4 16.4 0 0 1-9.6-13.2M-6 15A16.2 16.2 0 0 0 5 15.4"/></g></g></g><g transform="translate(13.5 13.5)"><g class="mo-seal"><rect x="-4" y="-4" width="8" height="8" rx="1.3" fill="var(--mo-red)"/><path d="M-1.9-1.9H1.9V1.9H-1.9ZM0-1.9V1.9" stroke="var(--mo-paper)" stroke-width=".8"/></g></g>`)
}

const farol = svg('-20 -3 40 46', '<g class="mo-swing"><path d="M0-3V6" stroke="var(--mo-ink)" stroke-width="1" stroke-linecap="round"/><circle class="mo-glow" cy="17.5" r="17" fill="var(--mo-gold)"/><path d="M-4.6 8C-15 9.6-15 25.4-4.6 27H4.6C15 25.4 15 9.6 4.6 8Z" fill="var(--mo-red)"/><path d="M0 8V27M-2.6 8C-7.4 12.5-7.4 22.5-2.6 27M2.6 8C7.4 12.5 7.4 22.5 2.6 27" stroke="var(--mo-gold)" stroke-width=".7"/><path d="M-5.4 5.8H5.4V8.4H-5.4ZM-5.4 26.6H5.4V29.2H-5.4Z" fill="var(--mo-gold)"/><path d="M0 29.2V33M-2 33h4M-1.8 33.5V40M0 33.5V41.5M1.8 33.5V40" stroke="var(--mo-red)" stroke-width=".9" stroke-linecap="round"/></g>')

// Ábaco: el del icono de Gestión; las cuentas suben y bajan por sus varillas.
const abaco = svg('-22 -18 44 36', '<rect x="-19" y="-15" width="38" height="30" rx="3" stroke="var(--mo-ink)" stroke-width="2"/><path d="M-19-5H19" stroke="var(--mo-ink)" stroke-width="1.6"/>'
  + [-12, -4, 4, 12].map((x, index) => `<path d="M${x}-15V15" stroke="var(--mo-gold)" stroke-width="1"/><g class="mo-bead" style="--i:${index};--y:3.4px"><ellipse cx="${x}" cy="-12" rx="3.3" ry="2" fill="var(--mo-gold)"/></g><g class="mo-bead" style="--i:${index};--y:-6px"><ellipse cx="${x}" cy="4" rx="3.3" ry="2" fill="var(--mo-red)"/><ellipse cx="${x}" cy="8.2" rx="3.3" ry="2" fill="var(--mo-red)"/></g><ellipse cx="${x}" cy="12.4" rx="3.3" ry="2" fill="var(--mo-red)"/>`).join(''))

/** Una carga por sección, a juego con su icono del menú. Lo que no esté aquí (abrir la app, Hoy) es el bagua. */
export function sectionLoader(path: string): LoaderId {
  if (path.startsWith('/calendario/gestionar') || path.startsWith('/gestion') || path.startsWith('/datos')) return 'abaco'
  if (path.startsWith('/calendario')) return 'farol'
  if (path.startsWith('/actividades')) return 'abanico'
  if (path.startsWith('/enciclopedia')) return 'pincel'
  if (path.startsWith('/mi-ficha') || path.startsWith('/alumnos')) return 'cinturones'
  return 'bagua'
}

/** El dibujo de una carga, como HTML (texto fijo de este fichero, sin datos de nadie). */
export function loaderMarkup(id: LoaderId): string {
  if (id === 'siluetas') return '<div class="mo-shapes" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
  if (id === 'cinturones') return cinturones()
  if (id === 'pincel') return pincel()
  return { bagua, abanico, farol, abaco }[id]
}

const octagon = '<svg viewBox="-20 -20 40 40" fill="none" stroke="var(--mo-line)" stroke-width="2.6"><path d="M-7-17H7L17-7V7L7 17H-7L-17 7V-7Z"/><path d="M-4.4-10.6H4.4L10.6-4.4V4.4L4.4 10.6H-4.4L-10.6 4.4V-4.4Z" stroke-opacity=".6"/></svg>'
const lock = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#251915"/><path d="M14.5 18v-3.4a5.5 5.5 0 0 1 11 0V18" fill="none" stroke="#c99a3a" stroke-width="2.4"/><rect x="11.5" y="18" width="17" height="11.5" rx="2.4" fill="#c99a3a"/><path d="M20 22.2v3.2" stroke="#251915" stroke-width="2.2" stroke-linecap="round"/></svg>'
const touchable = 'button, a[href], summary, select, label:has(input), [role="button"], [data-blocked]'

/**
 * Respuesta al toque en toda la página, con un solo oyente. Pinta una capa encima de lo tocado, así
 * que no cambia ningún botón. Lo marcado con data-blocked (no se puede abrir) responde distinto.
 * Devuelve cómo quitarlo.
 */
export function listenTaps(root: Document | HTMLElement, choice: () => Pick<MotionChoice, 'tap' | 'blocked'>) {
  const onDown = (event: Event) => {
    const { clientX, clientY, target, button } = event as PointerEvent
    const element = target instanceof Element ? target.closest<HTMLElement>(touchable) : null
    if (!element || button > 0 || element.closest('[data-no-tap]')) return
    const blocked = element.closest('[data-blocked]')
    const { tap, blocked: answer } = choice()
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (blocked && answer === 'negar' && !calm) element.animate({ transform: ['none', 'translateX(-5px)', 'translateX(5px)', 'translateX(-3px)', 'none'] }, { duration: 260 })
    if (tap === 'hundir' && !blocked && !calm) element.animate({ transform: ['none', 'scale(0.955)', 'none'] }, { duration: 230, easing: 'ease-out' })
    const kind = blocked && answer === 'candado' ? 'candado' : tap === 'hundir' ? (blocked ? 'onda' : null) : tap
    if (!kind) return
    const box = element.getBoundingClientRect()
    const style = window.getComputedStyle(element)
    const layer = document.createElement('span')
    const mark = document.createElement('b')
    const free = kind === 'sello' || kind === 'candado'
    layer.className = free ? 'mo-tap free' : 'mo-tap'
    Object.assign(layer.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: style.borderRadius === '0px' ? '12px' : style.borderRadius })
    // Sobre un botón de color, la onda es clara; sobre fondo claro, roja; si no se puede abrir, gris.
    const light = (style.color.match(/\d+(\.\d+)?/gu) ?? ['0']).slice(0, 3).reduce((sum, value) => sum + Number(value), 0) > 560
    layer.style.setProperty('--mo-tone', blocked ? 'var(--color-muted, #7b6b61)' : light ? '#fff' : 'var(--color-red, #9b1f22)')
    layer.style.setProperty('--mo-line', light ? 'var(--color-gold, #c99a3a)' : 'var(--color-red, #9b1f22)')
    const x = clientX - box.left
    const y = clientY - box.top
    mark.style.setProperty('--d', `${2 * Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))}px`)
    Object.assign(mark.style, { left: `${x}px`, top: `${y}px` })
    mark.className = kind
    if (kind === 'sello') mark.innerHTML = octagon
    if (kind === 'candado') mark.innerHTML = lock
    layer.append(mark)
    document.body.append(layer)
    window.setTimeout(() => layer.remove(), 1000)
  }
  root.addEventListener('pointerdown', onDown, { passive: true })
  return () => root.removeEventListener('pointerdown', onDown)
}
