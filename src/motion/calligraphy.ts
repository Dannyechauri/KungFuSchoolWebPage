// Caligrafía propia, trazo a trazo y en su orden de escritura. Cada carácter vive en una casilla de
// 100×100. Un trazo son sus puntos y su tipo, que decide cómo aprieta el pincel a lo largo de él.
type Kind = 'h' | 'v' | 'p' | 'n' | 'd' | 'c' | 'k' | 'z'
type Stroke = [kind: Kind, width: number, ...points: number[]]

// h horizontal · v vertical · p caída a la izquierda · n caída a la derecha · d punto · c esquina · k gancho · z quiebro
const pressure: Record<Kind, number[]> = {
  h: [0.95, 0.66, 0.6, 0.68, 1.08], v: [1.12, 0.84, 0.8, 0.84, 0.98], p: [1.1, 0.95, 0.8, 0.55, 0.12],
  n: [0.22, 0.5, 0.9, 1.4, 0.16], d: [0.3, 0.75, 1.1, 1.2, 0.7], c: [0.85, 0.7, 1.15, 0.95, 0.8],
  k: [1.12, 0.86, 0.86, 0.95, 0.12], z: [0.85, 0.75, 1.05, 0.7, 0.12],
}

/** «La bondad suprema es como el agua»: 上善若水, comienzo del capítulo 8 del Tao Te Ching. */
export const phrase: Stroke[][] = [
  [['v', 10, 48, 12, 49, 48, 49, 83], ['h', 9, 51, 45, 66, 43, 79, 42], ['h', 10, 8, 85, 50, 83, 93, 83]],
  [['d', 7, 33, 5, 38, 9, 42, 15], ['p', 7, 67, 3, 62, 10, 56, 16], ['h', 6.5, 23, 21, 50, 19, 78, 18], ['h', 6.5, 28, 32, 50, 30.5, 72, 29.5], ['h', 7, 13, 43, 50, 41, 88, 40], ['v', 7, 50, 20, 50, 40, 50, 57], ['d', 7, 30, 47, 34, 51, 38, 56], ['p', 7, 71, 45, 66, 51, 61, 56], ['h', 7.5, 6, 62, 50, 60, 95, 59], ['v', 7, 28, 70, 30, 82, 33, 96], ['c', 7, 29, 71, 50, 69.5, 73, 68, 70, 82, 67, 94], ['h', 6.5, 33, 91, 50, 90, 67, 89.5]],
  [['h', 7.5, 12, 20, 50, 18, 89, 17], ['v', 7.5, 34, 6, 36, 18, 38, 31], ['p', 8, 66, 4, 63, 18, 60, 31], ['h', 8, 7, 45, 50, 42.5, 94, 41], ['p', 8.5, 49, 31, 41, 53, 27, 73, 6, 90], ['v', 7.5, 37, 64, 39, 78, 42, 95], ['c', 7.5, 38, 65, 57, 63, 79, 62, 76, 77, 73, 92], ['h', 7, 42, 89, 57, 88, 73, 87]],
  [['k', 10.5, 49, 6, 51, 40, 51, 88, 47, 90, 36, 80], ['z', 8.5, 11, 37, 26, 35, 40, 33, 30, 56, 7, 80], ['p', 8.5, 84, 20, 72, 32, 56, 43], ['n', 10, 54, 41, 66, 58, 78, 72, 96, 84]],
]

/** 福, buena suerte: el que se pega en las puertas en Año Nuevo. */
export const luck: Stroke[] = [
  ['d', 8, 22, 5, 27, 10, 31, 16], ['z', 7.5, 7, 29, 22, 27, 38, 25, 27, 44, 5, 62], ['v', 8, 24, 46, 24, 70, 24, 97], ['d', 7, 28, 47, 34, 52, 40, 59],
  ['h', 7, 48, 14, 70, 12, 94, 11], ['v', 6.5, 55, 24, 56, 34, 58, 45], ['c', 6.5, 56, 25, 71, 24, 88, 22.5, 86, 33, 83, 42], ['h', 6, 58, 41, 71, 40, 84, 39.5],
  ['v', 7, 49, 53, 51, 74, 53, 97], ['c', 7, 50, 54, 71, 52.5, 94, 51, 92, 72, 90, 95], ['h', 6, 53, 71, 71, 70, 90, 69.5], ['v', 6, 71, 54, 71, 72, 71, 89], ['h', 6.5, 54, 90, 71, 89.5, 89, 89],
]

const round = (value: number) => Math.round(value * 10) / 10

/** Contorno de un trazo: sigue sus puntos y ensancha o afina según el tipo. Las esquinas se respetan. */
function outline([kind, width, ...flat]: Stroke) {
  const points = flat.flatMap((value, index) => (index % 2 ? [] : [[value, flat[index + 1]!] as const]))
  const corner = kind === 'c' || kind === 'z' || kind === 'k' ? 2 : -1
  const at = (index: number) => points[Math.max(0, Math.min(points.length - 1, index))]!
  const path: [number, number][] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const [p1, p2] = [at(index), at(index + 1)]
    const p0 = index === corner ? p1 : at(index - 1)
    const p3 = index + 1 === corner ? p2 : at(index + 2)
    for (let step = 0; step < 8; step += 1) {
      const t = step / 8
      const spline = (axis: 0 | 1) => 0.5 * (2 * p1[axis] + (p2[axis] - p0[axis]) * t + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t + (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t * t * t)
      path.push([spline(0), spline(1)])
    }
  }
  path.push([...at(points.length - 1)] as [number, number])
  const profile = pressure[kind]
  const half = (index: number) => {
    const place = (index / (path.length - 1)) * (profile.length - 1)
    const low = Math.min(profile.length - 2, Math.floor(place))
    return (width / 2) * (profile[low]! + (profile[low + 1]! - profile[low]!) * (place - low))
  }
  // Un contorno por tramo recto o curvo (se parte en la esquina) y un círculo en cada punta y esquina.
  const breaks = corner > 0 ? [0, corner * 8, path.length - 1] : [0, path.length - 1]
  const shapes: string[] = []
  for (let part = 0; part < breaks.length - 1; part += 1) {
    const sides: [string[], string[]] = [[], []]
    for (let index = breaks[part]!; index <= breaks[part + 1]!; index += 1) {
      const from = path[Math.max(breaks[part]!, index - 1)]!
      const to = path[Math.min(breaks[part + 1]!, index + 1)]!
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
      const [nx, ny] = [(-(to[1] - from[1]) / length) * half(index), ((to[0] - from[0]) / length) * half(index)]
      const [x, y] = path[index]!
      sides[0].push(`${round(x + nx)} ${round(y + ny)}`)
      sides[1].unshift(`${round(x - nx)} ${round(y - ny)}`)
    }
    shapes.push(`M${[...sides[0], ...sides[1]].join('L')}Z`)
  }
  for (const index of breaks) {
    const [x, y] = path[index]!
    const r = round(half(index))
    shapes.push(`M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${round(2 * r)} 0a${r} ${r} 0 1 0 ${round(-2 * r)} 0Z`)
  }
  return { shapes: shapes.map((shape) => `<path d="${shape}"/>`).join(''), line: `M${path.filter((_, index) => index % 2 === 0 || index === path.length - 1).map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}` }
}

/** Un carácter entero, sin animar. */
export const character = (strokes: Stroke[]) => strokes.map((stroke) => outline(stroke).shapes).join('')

/** Un carácter que se va escribiendo: empieza en `start` segundos y tarda `length`. */
export function writing(strokes: Stroke[], id: string, start: number, length: number) {
  const each = length / strokes.length
  return strokes.map((stroke, index) => {
    const { shapes, line } = outline(stroke)
    return `<clipPath id="${id}-${index}">${shapes}</clipPath><path class="mo-write" clip-path="url(#${id}-${index})" d="${line}" pathLength="1" stroke-width="${stroke[1] * 1.9}" style="animation-delay:${(start + index * each).toFixed(3)}s;animation-duration:${(each * 1.35).toFixed(3)}s"/>`
  }).join('')
}
