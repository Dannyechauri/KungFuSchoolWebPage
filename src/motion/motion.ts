import { character, luck, phrase, writing } from './calligraphy'

// Dibujos y efectos de las animaciones, sin depender de React (los usa también la página de comparación).
export type LoaderId = 'bagua' | 'abanico' | 'cinturones' | 'pincel' | 'farol' | 'abaco' | 'siluetas'
export type ChangeId = 'suave' | 'tinta' | 'biombo'
export type TapId = 'onda' | 'tinta' | 'sello' | 'hundir'
export type BlockedId = 'candado' | 'negar' | 'igual'
export type MotionChoice = { loader: LoaderId | 'seccion'; change: ChangeId; tap: TapId; blocked: BlockedId; minimum: number }

/** Lo elegido por Adrià. El mínimo (en milisegundos) solo se aplica al entrar en una sección del menú. */
export const defaultChoice: MotionChoice = { loader: 'seccion', change: 'suave', tap: 'hundir', blocked: 'candado', minimum: 1200 }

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

// Cinturón de tela. Los colores van en un degradado que se desplaza: cada color se mezcla con el
// siguiente en un tramo corto, en el orden de los grados. Empieza cada vez por uno distinto.
const beltColors = ['#fbf6ea', '#f2c81e', '#ee7f22', '#2f8f4e', '#2261b3', '#74451f', '#211a18']
const beltSpan = 72
const beltSeconds = 0.8
let ids = 0
const cinturones = () => {
  const id = `mo-belt-${ids += 1}`
  const total = beltSpan * beltColors.length
  const first = Math.floor(Math.random() * beltColors.length)
  const stops = beltColors.flatMap((color, index) => [0.1, 0.84].map((edge) => `<stop offset="${((index + edge) / beltColors.length).toFixed(4)}" stop-color="${color}"/>`)).join('')
  // La tela de una pieza: su forma recorta una banda de colores que pasa por detrás.
  let pieces = 0
  const cloth = (d: string) => {
    const clip = `${id}-${pieces += 1}`
    return `<clipPath id="${clip}"><path d="${d}"/></clipPath><g clip-path="url(#${clip})"><rect class="mo-dye" style="--w:${-total}px;animation-duration:${beltColors.length * beltSeconds}s;animation-delay:${-first * beltSeconds}s" x="-34" y="-14" width="${2 * total}" height="44" fill="url(#${id})"/></g><path d="${d}" fill="none" stroke="var(--mo-edge, #2b1c14)" stroke-opacity=".55" stroke-width=".5" stroke-linejoin="round"/>`
  }
  const seam = 'fill="none" stroke-width=".35" stroke-linecap="round"'
  const seams = (d: string) => `<path d="${d}" ${seam} stroke="#000" stroke-opacity=".28"/><path d="${d}" ${seam} stroke="#fff" stroke-opacity=".34" transform="translate(0 .4)"/>`
  return svg('-26 -13 52 42', `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-34" y1="0" x2="${total - 34}" y2="0" spreadMethod="repeat">${stops}</linearGradient>
<g class="mo-tail" style="--s:-4deg">${cloth('M-3.4 3.6C-6.2 8.4-7.4 12.6-11.8 17.4C-13 18.9-13.6 20.2-14 21.6C-11.8 22-9.4 23-7.7 24.4C-6.6 21.4-4.8 19.4-3.4 15.8C-2 12.2-.9 8.6 1.4 5Z')}${seams('M-2.2 5.2C-5 10-6.4 14.4-10.4 19.2M-.6 5.6C-3.2 10.8-4.6 15.6-8.6 21.4')}<path d="M-3.4 3.6C-5 6.4-6 8.6-7 10.8C-4.6 9.4-1.6 7.6 1.4 5Z" fill="#000" fill-opacity=".24"/></g>
<g class="mo-tail" style="--s:5deg">${cloth('M2.4 3.8C5 8 6.4 11 9.4 14.6C11.2 16.8 13.4 18 14.6 19.4C13.4 21.2 11.4 23.4 9.2 24.6C7.2 21.8 4.8 20.2 3 16.6C1.2 13 .4 9-1.4 5.4Z')}${seams('M1.6 5.4C4 10 5.6 13.4 11.8 20.2M.2 5.8C2.2 10.6 3.4 15.4 9.4 22')}<path d="M2.4 3.8C3.8 6.4 5 8.2 6.2 10.2C3.4 9.6.8 8-1.4 5.4Z" fill="#000" fill-opacity=".24"/></g>
${cloth('M-25-3.7C-19-5.5-12-5-4.4-4.2C-3.6-1.6-3.6 1.8-4.4 4.2C-12 4.9-18 3.5-24.8 4.9C-25.7 2-25.7-1-25-3.7Z')}${seams('M-24.6-1.9C-18-3.5-11.6-3-4.4-2.4M-24.9 1C-18-.6-11.6.3-4.4 0M-24.6 3.1C-18 1.7-11.6 2.8-4.4 2.4')}
${cloth('M25-4.4C18-5.2 12-4.6 4.4-4.2C3.6-1.6 3.6 1.8 4.4 4.2C12 4.4 18 4.8 24.7 3.5C25.7 1 25.7-1.9 25-4.4Z')}${seams('M24.7-2.6C18-3.2 12-2.7 4.4-2.4M25 .1C18 .1 12 .5 4.4 0M24.6 2C18 3 12 2.6 4.4 2.4')}
<path d="M-4.4-4.2C-6-4.4-8-4.5-9.6-4.4C-8.4-1.4-8.4 1.6-9.4 4.4C-7.6 4.4-6 4.3-4.4 4.2ZM4.4-4.2C6-4.3 8-4.4 9.4-4.4C8.4-1.4 8.4 1.6 9.6 4.4C7.6 4.4 6 4.3 4.4 4.2Z" fill="#000" fill-opacity=".2"/>
${cloth('M-5.5-4.7C-3.2-6.9 2.4-7.1 5-5.5C6.7-3.4 6.7 2.6 5.2 5.2C2.6 7.1-2.8 7.2-5.2 5.4C-6.8 2.8-6.9-2.4-5.5-4.7Z')}
<path d="M-6.2-1.6C-2.4-3.8 2.6-2.4 6 1.4C6 3 5.8 4.2 5.2 5.2C2.2 1.4-2 .6-6.3 2C-6.4.8-6.4-.5-6.2-1.6Z" fill="#000" fill-opacity=".17"/>${seams('M-5.8-3C-2-4.8 3-3.6 6-.4M-6-.4C-2-2 2.4-.6 5.6 3')}<path d="M-4.4-5.2C-2-6.4 2-6.5 4.2-5.4" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".6" stroke-linecap="round"/>`)
}

// Pergamino: se va escribiendo «上善若水» («la bondad suprema es como el agua», Tao Te Ching, 8) y, a la
// vez, un guandao a tinta. Al final, el sello. Se escribe una vez y se queda.
const pincel = () => {
  const id = `mo-tao-${ids += 1}`
  return svg('0 0 124 160', `<defs><linearGradient id="${id}-p" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f3e3bb"/><stop offset=".5" stop-color="#ead49f"/><stop offset="1" stop-color="#dcc083"/></linearGradient><linearGradient id="${id}-w" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#8a5230"/><stop offset=".45" stop-color="#5a3019"/><stop offset="1" stop-color="#32190c"/></linearGradient><mask id="${id}-b" maskUnits="userSpaceOnUse" x="0" y="0" width="124" height="160"><path class="mo-write mo-white" d="M43 72C33 58 27 42 41 18" pathLength="1" stroke-width="40" style="animation-delay:.42s;animation-duration:.4s"/></mask></defs>
<path d="M13 10H111L110 40L111.6 73L110.2 104L111 150H13L14.2 118L12.6 88L14 52Z" fill="url(#${id}-p)"/><g fill="#a9782f"><path d="M13 10H111L110.6 26C84 17 40 18 13.4 27Z" fill-opacity=".2"/><path d="M13 150H111L110.4 130C80 143 44 142 13.8 133Z" fill-opacity=".24"/><circle cx="26" cy="34" r="6" fill-opacity=".1"/><circle cx="68" cy="112" r="9" fill-opacity=".08"/><circle cx="101" cy="138" r="7" fill-opacity=".13"/></g><path d="M20 17H104V143H20Z" fill="none" stroke="#9b3a26" stroke-opacity=".35" stroke-width=".8"/>
<g stroke="#20140f" fill="none" stroke-linecap="round"><path class="mo-write" d="M41 137L43 74" pathLength="1" stroke-width="2.8" style="animation-delay:.08s;animation-duration:.4s"/><path class="mo-write" d="M38.4 72.4L47.6 73.4" pathLength="1" stroke-width="3.6" style="animation-delay:.42s;animation-duration:.12s"/></g>
<g mask="url(#${id}-b)"><path d="M40 71C31 62 25.6 51 27 39C28 30 33 23.6 42 18C40.6 23.6 41 27.6 43.4 31.4L51.4 29.6C48.4 34 47.2 37.4 48 41.6C49.4 50 48.6 61 45.6 71.4Z" fill="#7d746c" fill-opacity=".45" stroke="#20140f" stroke-width="1.7" stroke-linejoin="round"/><path d="M31.4 50C30 41 32.6 32 38.4 26M42 67C44.6 57 45 48 43.4 39" fill="none" stroke="#20140f" stroke-width=".8" stroke-opacity=".7" stroke-linecap="round"/></g>
<g class="mo-pop" style="animation-delay:.78s"><path d="M50.8 30C56 32 57.6 37 56.6 45M50.8 30C54 33 54.6 38 52.8 46M50.8 30C58 31.4 60.6 36 60.4 42.6" fill="none" stroke="#a5231f" stroke-width="1.9" stroke-linecap="round"/><path d="M41 137L40.2 143.6L43 138Z" fill="#20140f"/></g>
<g stroke="#1c110d" fill="none" stroke-linejoin="round">${phrase.map((strokes, index) => `<g transform="translate(70.5 ${20.5 + index * 29.4}) scale(.275)">${writing(strokes, `${id}-${index}`, 0.05 + index * 0.24, 0.25)}</g>`).join('')}</g>
<g transform="translate(60 132)"><g class="mo-stamp" style="animation-delay:1.02s"><rect x="-5.4" y="-5.4" width="10.8" height="10.8" rx="1.4" fill="#a5231f"/><g transform="translate(-4.2 -4.2) scale(.084)" fill="#f6e6c1">${character(luck)}</g></g></g>
<g fill="url(#${id}-w)"><rect x="6" y="4.4" width="112" height="8.4" rx="3.6"/><rect x="6" y="147.2" width="112" height="8.4" rx="3.6"/></g><g fill="#c99a3a"><rect x="2" y="3.4" width="6" height="10.4" rx="2.4"/><rect x="116" y="3.4" width="6" height="10.4" rx="2.4"/><rect x="2" y="146.2" width="6" height="10.4" rx="2.4"/><rect x="116" y="146.2" width="6" height="10.4" rx="2.4"/></g>`)
}

// Farol de Año Nuevo; de arriba abajo se pega a su lado un 福 («buena suerte») como los de las puertas.
const farol = () => {
  const id = `mo-fu-${ids += 1}`
  return svg('-22 -3 48 48', `<mask id="${id}" maskUnits="userSpaceOnUse" x="-14" y="-14" width="28" height="28"><rect class="mo-paste" x="-14" y="-14" width="28" height="28" fill="#fff"/></mask>
<g class="mo-swing"><path d="M0-3V6" stroke="var(--mo-ink)" stroke-width="1" stroke-linecap="round"/><circle class="mo-glow" cy="17.5" r="17" fill="var(--mo-gold)"/><path d="M-4.6 8C-15 9.6-15 25.4-4.6 27H4.6C15 25.4 15 9.6 4.6 8Z" fill="var(--mo-red)"/><path d="M0 8V27M-2.6 8C-7.4 12.5-7.4 22.5-2.6 27M2.6 8C7.4 12.5 7.4 22.5 2.6 27" stroke="var(--mo-gold)" stroke-width=".7"/><path d="M-5.4 5.8H5.4V8.4H-5.4ZM-5.4 26.6H5.4V29.2H-5.4Z" fill="var(--mo-gold)"/><path d="M0 29.2V33M-2 33h4M-1.8 33.5V40M0 33.5V41.5M1.8 33.5V40" stroke="var(--mo-red)" stroke-width=".9" stroke-linecap="round"/></g>
<g transform="translate(14.4 31.6)"><g class="mo-press"><g mask="url(#${id})"><path d="M0-11.2L11.2 0L0 11.2L-11.2 0Z" fill="#251915" fill-opacity=".22" transform="translate(.7 .9)"/><path d="M0-11.2L11.2 0L0 11.2L-11.2 0Z" fill="#c4201f"/><path d="M0-9.6L9.6 0L0 9.6L-9.6 0Z" fill="none" stroke="#f0c65a" stroke-width=".6"/><g transform="translate(-5.3 -5.4) scale(.106)" fill="#f5d06a">${character(luck)}</g></g><path class="mo-fold" d="M-11.4 0Q0 2.6 11.4 0L10 3Q0 6-10 3Z" fill="#e9b9a4"/></g></g>`)
}

// Ábaco chino (suanpan): marco de madera, varillas de bambú, dos cuentas arriba (valen 5) y cinco abajo
// (valen 1), redondeadas. Cuenta la que toca la barra. Hace sumas de verdad, columna a columna.
const sums = [168, 257, 389, 1052]
const rods = 9
const abaco = () => {
  // Estado de las columnas después de cada movimiento, empezando por las cifras altas, como se hace a mano.
  const digits = Array.from({ length: rods }, () => 0)
  const states = [[...digits], [...digits]]
  for (const sum of sums) {
    const shown = String(sum)
    for (let place = shown.length - 1; place >= 0; place -= 1) {
      let column = rods - 2 - place
      let carry = Number(shown[shown.length - 1 - place])
      if (!carry) continue
      while (carry) {
        const value = digits[column]! + carry
        digits[column] = value % 10
        carry = value > 9 ? 1 : 0
        column -= 1
      }
      states.push([...digits])
    }
  }
  states.push([...digits], [...digits])
  const slot = 0.17
  const total = states.length * slot
  const id = `mo-abaco-${ids += 1}`
  const styles = new Map<string, string>()
  const bead = (x: number, y: number, shifted: (digit: number) => boolean, column: number, travel: number) => {
    const places = states.map((state) => (shifted(state[column]!) ? travel : 0))
    const values: number[] = []
    const times: number[] = []
    places.forEach((place, index) => {
      const before = places[Math.max(0, index - 1)]!
      if (index && before === place) return
      if (index) { values.push(before); times.push(index / states.length) }
      values.push(place)
      times.push(index ? (index + 0.55) / states.length : 0)
    })
    // Al terminar, todas vuelven a su sitio de golpe, como al sacudir el ábaco para empezar otra cuenta.
    if (values.at(-1) !== 0) { values.push(values.at(-1)!, 0); times.push(0.975, 1) } else { values.push(0); times.push(1) }
    const moving = values.some((value) => value !== 0)
    const steps = values.map((value, index) => `${(times[index]! * 100).toFixed(2)}%{transform:translateY(${value}px)}`).join('')
    if (moving && !styles.has(steps)) styles.set(steps, `${id}-m${styles.size}`)
    return `<g${moving ? ` class="mo-bead" style="animation:${styles.get(steps)} ${total.toFixed(2)}s linear infinite"` : ''}><use href="#${id}" x="${x}" y="${y}"/></g>`
  }
  const columns = Array.from({ length: rods }, (_, column) => {
    const x = -32 + column * 8
    return `<path d="M${x}-25V25" stroke="#7c5a2b" stroke-width="1.5"/><path d="M${x - 0.3}-25V25" stroke="#dcbf7e" stroke-width=".7"/>`
      + [0, 1].map((index) => bead(x, -22.9 + index * 4.6, (digit) => index === 1 && digit >= 5, column, 4.4)).join('')
      + [0, 1, 2, 3, 4].map((index) => bead(x, 4.5 + index * 4.6, (digit) => index < digit % 5, column, -10.8)).join('')
  }).join('')
  const motion = [...styles].map(([steps, name]) => `@keyframes ${name}{${steps}}`).join('')
  return svg('-41 -31 82 62', `<style>${motion}</style><defs><linearGradient id="${id}-f" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#a8683a"/><stop offset=".5" stop-color="#7d4522"/><stop offset="1" stop-color="#55290f"/></linearGradient><radialGradient id="${id}-b" cx=".36" cy=".28" r=".85"><stop stop-color="#c8654a"/><stop offset=".42" stop-color="#8a2a1d"/><stop offset="1" stop-color="#40100b"/></radialGradient><g id="${id}"><rect x="-3.65" y="-2.15" width="7.3" height="4.3" rx="2.1" fill="url(#${id}-b)"/><path d="M-2.1-1Q-.4-1.6 1.5-1.1" fill="none" stroke="#ffd9bf" stroke-opacity=".55" stroke-width=".45" stroke-linecap="round"/></g></defs>
<rect x="-37" y="-27" width="74" height="54" fill="#e8d3a6" fill-opacity=".28"/>${columns}
<rect x="-37.4" y="-11.6" width="74.8" height="3" fill="url(#${id}-f)"/><path d="M-37-11.2H37" stroke="#d99b66" stroke-opacity=".6" stroke-width=".4"/>
<path fill="url(#${id}-f)" fill-rule="evenodd" d="M-38.5-30H38.5Q40.4-30 40.4-28V28Q40.4 30 38.5 30H-38.5Q-40.4 30-40.4 28V-28Q-40.4-30-38.5-30ZM-36-25.2V25.2H36V-25.2Z"/><path d="M-39-28.8H39" stroke="#e0a673" stroke-opacity=".55" stroke-width=".6"/><g fill="#c99a3a"><path d="M-40.4-24V-28Q-40.4-30-38.5-30H-34.4L-36-25.2ZM40.4-24V-28Q40.4-30 38.5-30H34.4L36-25.2ZM-40.4 24V28Q-40.4 30-38.5 30H-34.4L-36 25.2ZM40.4 24V28Q40.4 30 38.5 30H34.4L36 25.2Z"/></g>`)
}

/** Las páginas del menú: al entrar en ellas la animación se ve entera. En las demás solo se evita el salto. */
export const mainPages = ['/', '/calendario', '/actividades', '/enciclopedia', '/mi-ficha', '/alumnos', '/gestion']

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
  if (id === 'bagua') return bagua
  if (id === 'abanico') return abanico
  return { cinturones, pincel, farol, abaco }[id]()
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
