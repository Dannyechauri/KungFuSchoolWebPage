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

// 知, conocer; va también, aplastado, en la mitad de arriba de 智 (sabio).
const know: Stroke[] = [['p', 7.5, 23, 6, 17, 18, 7, 32], ['h', 7, 18, 22, 32, 21, 48, 20], ['h', 7.5, 5, 46, 28, 44, 53, 43], ['p', 8, 30, 22, 29, 50, 22, 72, 4, 93], ['d', 7.5, 33, 61, 42, 71, 50, 84], ['v', 7.5, 61, 30, 62, 56, 65, 86], ['c', 7.5, 62, 31, 77, 30, 94, 29, 92, 54, 89, 84], ['h', 6.5, 66, 77, 77, 76.5, 88, 76]]

/** Los caracteres de la cita, dibujados una vez y repetidos donde toque. */
export const glyphs: Record<string, Stroke[]> = {
  知: know,
  人: [['p', 9.5, 50, 7, 47, 38, 31, 66, 6, 91], ['n', 10, 48, 35, 60, 60, 76, 76, 96, 88]],
  者: [['h', 7, 22, 20, 45, 19, 69, 18], ['v', 7.5, 45, 4, 45, 22, 45, 40], ['h', 7.5, 7, 42, 50, 40, 93, 39], ['p', 8, 80, 9, 61, 37, 38, 58, 7, 76], ['v', 7, 34, 57, 34, 76, 35, 98], ['c', 7, 35, 58, 55, 57, 76, 56, 76, 76, 75, 98], ['h', 6, 37, 75, 55, 74.5, 73, 74], ['h', 6.5, 37, 93, 55, 92.5, 73, 92]],
  智: [...know.map(([kind, width, ...points]) => [kind, width * 0.82, ...points.map((value, index) => (index % 2 ? value * 0.53 : 6 + value * 0.88))] as Stroke), ['v', 6.5, 29, 59, 29, 78, 30, 99], ['c', 6.5, 30, 60, 50, 59, 73, 58, 73, 78, 72, 98], ['h', 5.5, 32, 78, 50, 77.5, 70, 77], ['h', 6, 32, 94, 50, 93.5, 70, 93]],
  自: [['p', 7.5, 52, 2, 47, 10, 38, 20], ['v', 7.5, 23, 21, 23, 58, 24, 98], ['c', 7.5, 24, 22, 50, 21, 78, 20, 78, 58, 77, 97], ['h', 6.5, 27, 44, 50, 43.5, 74, 43], ['h', 6.5, 27, 66, 50, 65.5, 74, 65], ['h', 7, 27, 90, 50, 89.5, 74, 89]],
  明: [['v', 7, 10, 20, 10, 48, 11, 80], ['c', 7, 11, 21, 25, 20, 40, 19, 40, 48, 39, 79], ['h', 6, 13, 47, 26, 46.5, 38, 46], ['h', 6.5, 13, 73, 26, 72.5, 38, 72], ['p', 8, 58, 9, 58, 50, 54, 74, 41, 96], ['c', 7.5, 59, 10, 74, 9, 91, 8, 91, 50, 90, 93], ['p', 6.5, 90, 93, 85, 92, 77, 85], ['h', 6, 60, 36, 74, 35, 88, 35], ['h', 6, 59, 60, 74, 59, 88, 59]],
  勝: [['p', 7, 13, 9, 13, 50, 11, 74, 3, 96], ['c', 6.5, 14, 10, 26, 9, 38, 8, 38, 50, 37, 93], ['h', 5.5, 16, 35, 26, 34, 35, 34], ['h', 5.5, 15, 59, 26, 58, 35, 58], ['d', 6.5, 53, 6, 57, 11, 61, 18], ['p', 6.5, 86, 2, 81, 10, 75, 18], ['h', 6.5, 48, 26, 68, 24.5, 91, 23], ['h', 6.5, 44, 43, 68, 41, 96, 40], ['p', 7.5, 68, 8, 64, 36, 57, 53, 41, 66], ['n', 7.5, 66, 42, 75, 52, 84, 59, 98, 65], ['c', 6.5, 50, 70, 68, 69, 87, 68, 85, 84, 77, 97], ['p', 7, 67, 57, 64, 76, 57, 88, 43, 99]],
  有: [['h', 8, 7, 24, 50, 21.5, 94, 20], ['p', 8.5, 49, 3, 41, 28, 27, 48, 5, 65], ['v', 7.5, 32, 42, 32, 68, 32, 98], ['c', 7.5, 33, 43, 54, 42, 76, 41, 76, 68, 75, 95], ['p', 6.5, 75, 95, 69, 94, 61, 88], ['h', 6, 36, 59, 54, 58, 72, 58], ['h', 6, 36, 76, 54, 75, 72, 75]],
  力: [['c', 9.5, 14, 34, 48, 31, 83, 29, 79, 62, 68, 92], ['p', 7.5, 68, 92, 60, 91, 49, 81], ['p', 10, 48, 5, 46, 40, 35, 68, 7, 95]],
  強: [['c', 6.5, 9, 12, 24, 11, 39, 10, 38, 20, 37, 31], ['h', 6, 13, 32, 26, 31, 37, 31], ['v', 6.5, 13, 32, 12, 42, 10, 54], ['c', 6.5, 11, 54, 25, 53, 40, 52, 38, 73, 32, 93], ['p', 6, 32, 93, 26, 92, 18, 84], ['p', 7, 69, 3, 61, 15, 49, 28], ['h', 6, 50, 28, 68, 26, 87, 24], ['d', 7, 77, 13, 83, 20, 91, 31], ['v', 6.5, 53, 41, 54, 52, 56, 66], ['c', 6.5, 54, 42, 72, 41, 91, 40, 90, 52, 88, 65], ['h', 6, 57, 63, 72, 62, 88, 62], ['v', 7, 72, 29, 72, 60, 72, 89], ['h', 6.5, 46, 92, 68, 89, 88, 86], ['d', 7, 80, 74, 87, 82, 95, 95]],
}

/**
 * Tao Te Ching, comienzo del capítulo 33: «Quien conoce a los demás es sabio; quien se conoce a sí
 * mismo, iluminado. Quien vence a los demás tiene fuerza; quien se vence a sí mismo es fuerte». Una
 * frase por columna; se lee de arriba abajo y de derecha a izquierda.
 */
export const verse = ['知人者智', '自知者明', '勝人者有力', '自勝者強']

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
  return shapes.map((shape) => `<path d="${shape}"/>`).join('')
}

/** Un carácter entero, sin animar. */
export const character = (strokes: Stroke[]) => strokes.map(outline).join('')
