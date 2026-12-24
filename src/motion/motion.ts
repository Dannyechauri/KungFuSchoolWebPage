import { character, glyphs, luck, verse } from './calligraphy'

// Dibujos y efectos de las animaciones, sin depender de React (los usa también la página de comparación).
export type LoaderId = 'bagua' | 'abanico' | 'cinturones' | 'pincel' | 'farol' | 'abaco' | 'siluetas'
export type ChangeId = 'suave' | 'tinta' | 'biombo'
export type TapId = 'onda' | 'tinta' | 'sello' | 'hundir'
export type BlockedId = 'candado' | 'negar' | 'igual'
export type MotionChoice = { loader: LoaderId | 'seccion'; change: ChangeId; tap: TapId; blocked: BlockedId; minimum: number }

/** Lo elegido por Adrià. El mínimo (en milisegundos) solo se aplica al entrar en una sección del menú. */
export const defaultChoice: MotionChoice = { loader: 'seccion', change: 'suave', tap: 'hundir', blocked: 'candado', minimum: 1050 }

const svg = (viewBox: string, body: string) => `<svg class="mo-loader" viewBox="${viewBox}" fill="none" aria-hidden="true">${body}</svg>`
const range = (count: number) => Array.from({ length: count }, (_, index) => index)

// El mismo bagua del menú: Cielo Anterior, cada trigrama de dentro (abajo) afuera (arriba).
const trigram = (lines: string) => [...lines].map((line, index) => {
  const y = -(10.6 + index * 2.7)
  const half = 3.5 + index * 1.05
  return line === '1' ? `M${-half} ${y}H${half}` : `M${-half} ${y}H-1.1M1.1 ${y}H${half}`
}).join('')
const bagua = svg('-18.6 -18.6 37.2 37.2', ['111', '011', '010', '001', '000', '100', '101', '110']
  .map((lines, index) => `<g transform="rotate(${index * 45})"><path class="mo-tri" style="--i:${index}" d="${trigram(lines)}" stroke-width="1.5" stroke-linecap="round"/></g>`).join('')
  + '<g class="mo-taiji"><circle r="7.15" fill="var(--mo-ink)"/><circle r="6.85" fill="var(--mo-paper)"/><path fill="var(--mo-ink)" fill-rule="evenodd" d="M0-6.86A6.86 6.86 0 0 1 0 6.86A3.43 3.43 0 0 1 0 0A3.43 3.43 0 0 0 0-6.86ZM0 2.38a1.05 1.05 0 1 0 .001 0Z"/><circle cy="-3.43" r="1.05" fill="var(--mo-ink)"/></g>')

// Abanico: las varillas de bambú se cruzan en la cabeza y las une un remache pequeño, como en los de verdad.
const abanico = svg('-29.5 -32 59 48', range(11)
  .map((index) => {
    const guard = index === 0 || index === 10
    return `<g class="mo-blade" style="--a:${(index - 5) * 14}deg"><path d="M-1.5-10L-3.9-28.6Q0-30.4 3.9-28.6L1.5-10Q0-10.8-1.5-10Z" fill="var(--mo-red)" fill-opacity="${index % 2 ? 1 : 0.8}"/><path d="M-3.6-26.4Q0-28.2 3.6-26.4" stroke="var(--mo-gold)" stroke-width="1"/><path d="${guard ? 'M-1-28.4L-1.15 2.4Q-1.1 4.4 0 4.4Q1.1 4.4 1.15 2.4L1-28.4Z' : 'M-.42-27.5L-.85 2.2Q-.8 3.8 0 3.8Q.8 3.8 .85 2.2L.42-27.5Z'}" fill="${guard ? '#8a5327' : '#d9ac57'}" stroke="#5e3413" stroke-opacity=".55" stroke-width=".22"/></g>`
  }).join('')
  + '<circle r=".95" fill="#6b3d18"/><circle r=".6" fill="#f0d08a"/><path d="M0 3.6Q.5 5.6 0 7.4" stroke="var(--mo-red)" stroke-width=".7" stroke-linecap="round"/><path d="M-1.1 7.4H1.1L1.7 13.6Q0 14.6-1.7 13.6Z" fill="var(--mo-red)"/><path d="M-1.2 7.2H1.2V8.4H-1.2Z" fill="var(--mo-gold)"/><path d="M-.6 9V13.6M.6 9V13.6" stroke="#5c1012" stroke-opacity=".5" stroke-width=".3"/>')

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
  // Cada color es liso alrededor de su centro y se funde con el siguiente. La serie empieza y acaba en
  // mitad del blanco, así que del negro al blanco también hay fundido al repetirse.
  const stops = [...beltColors, beltColors[0]!].flatMap((color, index) => [index - 0.37, index + 0.37]
    .filter((place) => place > 0 && place < beltColors.length)
    .map((place) => `<stop offset="${(place / beltColors.length).toFixed(4)}" stop-color="${color}"/>`)).join('')
  // La tela de una pieza: su forma recorta una banda de colores que pasa por detrás.
  let pieces = 0
  const cloth = (d: string) => {
    const clip = `${id}-${pieces += 1}`
    return `<clipPath id="${clip}"><path d="${d}"/></clipPath><g clip-path="url(#${clip})"><rect class="mo-dye" style="--w:${-total}px;animation-duration:${beltColors.length * beltSeconds}s;animation-delay:${-first * beltSeconds}s" x="-34" y="-14" width="${2 * total}" height="44" fill="url(#${id})"/></g><path d="${d}" fill="none" stroke="var(--mo-edge, #2b1c14)" stroke-opacity=".55" stroke-width=".5" stroke-linejoin="round"/>`
  }
  const seam = 'fill="none" stroke-width=".35" stroke-linecap="round"'
  const seams = (d: string) => `<path d="${d}" ${seam} stroke="#000" stroke-opacity=".28"/><path d="${d}" ${seam} stroke="#fff" stroke-opacity=".34" transform="translate(0 .4)"/>`
  return svg('-26.4 -9 52.8 36', `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${total}" y2="0" spreadMethod="repeat">${stops}</linearGradient>
<g class="mo-tail" style="--s:-4deg">${cloth('M-3.4 3.6C-6.2 8.4-7.4 12.6-11.8 17.4C-13 18.9-13.6 20.2-14 21.6C-11.8 22-9.4 23-7.7 24.4C-6.6 21.4-4.8 19.4-3.4 15.8C-2 12.2-.9 8.6 1.4 5Z')}${seams('M-2.2 5.2C-5 10-6.4 14.4-10.4 19.2M-.6 5.6C-3.2 10.8-4.6 15.6-8.6 21.4')}<path d="M-3.4 3.6C-5 6.4-6 8.6-7 10.8C-4.6 9.4-1.6 7.6 1.4 5Z" fill="#000" fill-opacity=".24"/></g>
<g class="mo-tail" style="--s:5deg">${cloth('M2.4 3.8C5 8 6.4 11 9.4 14.6C11.2 16.8 13.4 18 14.6 19.4C13.4 21.2 11.4 23.4 9.2 24.6C7.2 21.8 4.8 20.2 3 16.6C1.2 13 .4 9-1.4 5.4Z')}${seams('M1.6 5.4C4 10 5.6 13.4 11.8 20.2M.2 5.8C2.2 10.6 3.4 15.4 9.4 22')}<path d="M2.4 3.8C3.8 6.4 5 8.2 6.2 10.2C3.4 9.6.8 8-1.4 5.4Z" fill="#000" fill-opacity=".24"/></g>
${cloth('M-25-3.7C-19-5.5-12-5-4.4-4.2C-3.6-1.6-3.6 1.8-4.4 4.2C-12 4.9-18 3.5-24.8 4.9C-25.7 2-25.7-1-25-3.7Z')}${seams('M-24.6-1.9C-18-3.5-11.6-3-4.4-2.4M-24.9 1C-18-.6-11.6.3-4.4 0M-24.6 3.1C-18 1.7-11.6 2.8-4.4 2.4')}
${cloth('M25-4.4C18-5.2 12-4.6 4.4-4.2C3.6-1.6 3.6 1.8 4.4 4.2C12 4.4 18 4.8 24.7 3.5C25.7 1 25.7-1.9 25-4.4Z')}${seams('M24.7-2.6C18-3.2 12-2.7 4.4-2.4M25 .1C18 .1 12 .5 4.4 0M24.6 2C18 3 12 2.6 4.4 2.4')}
<path d="M-4.4-4.2C-6-4.4-8-4.5-9.6-4.4C-8.4-1.4-8.4 1.6-9.4 4.4C-7.6 4.4-6 4.3-4.4 4.2ZM4.4-4.2C6-4.3 8-4.4 9.4-4.4C8.4-1.4 8.4 1.6 9.6 4.4C7.6 4.4 6 4.3 4.4 4.2Z" fill="#000" fill-opacity=".2"/>
${cloth('M-5.5-4.7C-3.2-6.9 2.4-7.1 5-5.5C6.7-3.4 6.7 2.6 5.2 5.2C2.6 7.1-2.8 7.2-5.2 5.4C-6.8 2.8-6.9-2.4-5.5-4.7Z')}
<path d="M-6.2-1.6C-2.4-3.8 2.6-2.4 6 1.4C6 3 5.8 4.2 5.2 5.2C2.2 1.4-2 .6-6.3 2C-6.4.8-6.4-.5-6.2-1.6Z" fill="#000" fill-opacity=".17"/>${seams('M-5.8-3C-2-4.8 3-3.6 6-.4M-6-.4C-2-2 2.4-.6 5.6 3')}<path d="M-4.4-5.2C-2-6.4 2-6.5 4.2-5.4" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".6" stroke-linecap="round"/>`)
}

// Pergamino: una espada recta (jian) arriba y, debajo, el pincel va escribiendo la cita del Tao Te Ching
// (ver calligraphy.ts). Al final se estampa el sello. Se escribe una vez y se queda escrito.
const columnsAt = [113, 91.5, 70, 48.5]
const pincel = () => {
  const id = `mo-tao-${ids += 1}`
  const text = verse.map((column, index) => `<g mask="url(#${id}-${index})">${[...column].map((glyph, row) => `<use href="#${id}-${glyph}" transform="translate(${columnsAt[index]! - 7.7} ${66 + row * 17.2}) scale(.154)"/>`).join('')}</g>`).join('')
  const masks = verse.map((column, index) => `<mask id="${id}-${index}" maskUnits="userSpaceOnUse" x="0" y="60" width="140" height="96"><path class="mo-write" stroke="#fff" d="M${columnsAt[index]} 63V${68 + column.length * 17.2}" pathLength="1" stroke-width="19" style="animation-delay:${(0.12 + index * 0.19).toFixed(2)}s;animation-duration:.19s"/></mask>`).join('')
  return svg('0 0 140 172', `<defs><linearGradient id="${id}-p" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f3e3bb"/><stop offset=".5" stop-color="#ead49f"/><stop offset="1" stop-color="#dcc083"/></linearGradient><linearGradient id="${id}-w" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#8a5230"/><stop offset=".45" stop-color="#5a3019"/><stop offset="1" stop-color="#32190c"/></linearGradient><linearGradient id="${id}-s" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f4f1e8"/><stop offset=".49" stop-color="#c3c1b8"/><stop offset=".51" stop-color="#8f8d86"/><stop offset="1" stop-color="#d8d5ca"/></linearGradient>${Object.entries(glyphs).map(([glyph, strokes]) => `<g id="${id}-${glyph}">${character(strokes)}</g>`).join('')}${masks}<mask id="${id}-j" maskUnits="userSpaceOnUse" x="-56" y="-12" width="112" height="24"><path class="mo-write" stroke="#fff" d="M-54 0H54" pathLength="1" stroke-width="24" style="animation-duration:.4s"/></mask></defs>
<path d="M13 10H127L126 44L127.6 80L126.2 114L127 162H13L14.2 126L12.6 92L14 54Z" fill="url(#${id}-p)"/><g fill="#a9782f"><path d="M13 10H127L126.6 26C96 17 46 18 13.4 27Z" fill-opacity=".2"/><path d="M13 162H127L126.4 142C92 155 48 154 13.8 145Z" fill-opacity=".24"/><circle cx="24" cy="104" r="6" fill-opacity=".1"/><circle cx="118" cy="38" r="7" fill-opacity=".09"/><circle cx="80" cy="152" r="8" fill-opacity=".1"/></g><path d="M19 17H121V155H19Z" fill="none" stroke="#9b3a26" stroke-opacity=".35" stroke-width=".8"/>
<path class="mo-pop" d="M27.5 51.4C25.6 54 28 56.6 26.4 59.4M26.4 59.4C24 64 24.6 70 23.2 76M26.4 59.4C26 65 27 71 26 77.6M26.4 59.4C28.4 64 28.4 70 29.4 75.6" fill="none" stroke="#a5231f" stroke-width="1.3" stroke-linecap="round" style="animation-delay:.1s"/>
<g transform="translate(73 38) rotate(-15)"><g mask="url(#${id}-j)" stroke="#20140f" stroke-width=".6" stroke-linejoin="round"><path d="M-24-2.7L42-1.9L51 0L42 1.9L-24 2.7Z" fill="url(#${id}-s)"/><path d="M-24 0H48" stroke-width=".35" stroke-opacity=".55"/><path d="M-41-1.7Q-34-2.5-27-1.8V1.8Q-34 2.5-41 1.7Z" fill="#4a2413"/><path d="M-38.6-2V2M-36-2.2V2.2M-33.4-2.2V2.2M-30.8-2.1V2.1" stroke="#d9ac57" stroke-width=".7"/><path d="M-22-5.6C-23.4-3.4-23.4 3.4-22 5.6C-24.6 4.8-26 3-28 2.6Q-28.8 0-28-2.6C-26-3-24.6-4.8-22-5.6Z" fill="#c99a3a"/><path d="M-41-2.4C-43-3.2-46.4-2.8-47.2 0C-46.4 2.8-43 3.2-41 2.4Q-40.2 0-41-2.4Z" fill="#c99a3a"/></g></g>
<g fill="#1c110d">${text}</g>
<g class="mo-brush-tip"><path d="M0 0C1.4-2.6 3.4-4.6 6.2-6L8-4C6.6-1.6 3.8 0 0 0Z" fill="#20140f"/><path d="M6-6.2L8.2-3.8L10.4-5.8L8.2-8.2Z" fill="#c99a3a"/><path d="M8.2-8.2L10.4-5.8L31-25.6L29.4-27.4Z" fill="#8a3a1c" stroke="#3d1a0b" stroke-width=".4"/></g>
<g transform="translate(30 144)"><g class="mo-stamp" style="animation-delay:.92s"><path d="M-8.4-8.1L8.2-8.5L8.6 8.2L-8 8.5Z" fill="#b3201c"/><path d="M-6.6-6.5L6.6-6.7L6.8 6.6L-6.4 6.7Z" fill="none" stroke="#f3e0b4" stroke-width=".7"/><path d="M-4.4-4.2H4.4M0-4.2V-1.4M-4.6-1.4H4.6V1.6M-4.6-1.4V4.6M-2 4.6V1.4H2V4.6M4.6 3.4V4.6" fill="none" stroke="#f3e0b4" stroke-width="1.15" stroke-linecap="square"/></g></g>
<g fill="url(#${id}-w)"><rect x="6" y="4.4" width="128" height="8.4" rx="3.6"/><rect x="6" y="159.2" width="128" height="8.4" rx="3.6"/></g><g fill="#c99a3a"><rect x="2" y="3.4" width="6" height="10.4" rx="2.4"/><rect x="132" y="3.4" width="6" height="10.4" rx="2.4"/><rect x="2" y="158.2" width="6" height="10.4" rx="2.4"/><rect x="132" y="158.2" width="6" height="10.4" rx="2.4"/></g>`)
}

// La borla del farol: cada hilo son tres tramos que van llegando tarde uno detrás de otro, por la inercia.
const thread = (index: number): string => {
  const lag = (0.3 + index * 0.05).toFixed(2)
  const part = (depth: number, inner: string) => `<g class="mo-strand" style="--k:${7 + depth * 4}deg;--l:${(Number(lag) + depth * 0.16).toFixed(2)}s"><path d="M0 0Q${(index % 2 ? 0.25 : -0.25).toFixed(2)} 1.7 0 3.4"/>${inner}</g>`
  const link = (inner: string) => `<g transform="translate(0 3.4)">${inner}</g>`
  return `<g transform="translate(${(index - 2) * 0.62} 3.6) rotate(${(index - 2) * -3})">${part(0, link(part(1, link(part(2, '')))))}</g>`
}
const tassel = `<g stroke="var(--mo-red)" stroke-width=".72" stroke-linecap="round">${range(5).map(thread).join('')}</g>`

// Farol de Año Nuevo; de arriba abajo se pega a su lado un 福 («buena suerte») como los de las puertas.
const farol = () => {
  const id = `mo-fu-${ids += 1}`
  return svg('-22 -3 48 48', `<mask id="${id}" maskUnits="userSpaceOnUse" x="-14" y="-14" width="28" height="28"><rect class="mo-paste" x="-14" y="-14" width="28" height="28" fill="#fff"/></mask>
<g class="mo-swing"><path d="M0-3V6" stroke="var(--mo-ink)" stroke-width="1" stroke-linecap="round"/><circle class="mo-glow" cy="17.5" r="17" fill="var(--mo-gold)"/><path d="M-4.6 8C-15 9.6-15 25.4-4.6 27H4.6C15 25.4 15 9.6 4.6 8Z" fill="var(--mo-red)"/><path d="M0 8V27M-2.6 8C-7.4 12.5-7.4 22.5-2.6 27M2.6 8C7.4 12.5 7.4 22.5 2.6 27" stroke="var(--mo-gold)" stroke-width=".7"/><path d="M-5.4 5.8H5.4V8.4H-5.4ZM-5.4 26.6H5.4V29.2H-5.4Z" fill="var(--mo-gold)"/><g transform="translate(0 29.2)"><g class="mo-strand" style="--k:5deg;--l:.18s"><path d="M0 0V2.4" stroke="var(--mo-red)" stroke-width=".8"/>${tassel}<ellipse cy="3" rx="1.7" ry="1.25" fill="var(--mo-gold)"/></g></g></g>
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

/** Tres gotas de tinta que se encienden por turno: el «cargando» común a todas las animaciones. */
export const loadingDots = '<svg class="mo-dots" viewBox="0 0 44 12" aria-hidden="true"><path d="M3 6.4C2.8 3.9 4.6 2.3 6.8 2.6C9 2.8 10 4.6 9.6 6.6C9.2 8.8 7.6 9.8 5.7 9.5C4 9.2 3.1 8.1 3 6.4Z"/><path d="M18.8 5.6C19 3.3 21 2.2 23 2.6C25.1 3 25.8 5 25.3 7C24.8 8.9 23 9.8 21.2 9.3C19.5 8.9 18.7 7.3 18.8 5.6Z"/><path d="M34.5 6.2C34.4 4 36 2.4 38.1 2.6C40.4 2.7 41.4 4.4 41.1 6.5C40.8 8.6 39.1 9.7 37.2 9.4C35.5 9.2 34.6 7.9 34.5 6.2Z"/></svg>'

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
