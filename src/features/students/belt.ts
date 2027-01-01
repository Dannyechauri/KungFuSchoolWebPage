// Color del cinturón tal como está escrito en la base de datos («Verde», «Marrón»…).
const beltColors: Record<string, string> = {
  blanco: '#ffffff', amarillo: '#f2c230', naranja: '#e07a1f', verde: '#2f8f4e',
  azul: '#2d5fc4', marron: '#7a4a2a', rojo: '#c62828', negro: '#1d1d1d',
}

/** Color CSS del cinturón, o null si no se reconoce («Sin cinturón»). */
export function beltSwatch(color: string | null | undefined) {
  const key = (color ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
  return beltColors[key] ?? null
}

/** «Cinturón Verde · Shaolin del Norte», o solo lo que tenga; vacío si no tiene ninguno. */
export const beltAndStyle = (belt: string | undefined, style: string | undefined) => [belt, style].filter(Boolean).join(' · ')
