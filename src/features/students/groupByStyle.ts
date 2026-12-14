/** Agrupa por estilo, con el estilo indicado primero y el resto por nombre. */
export function groupByStyle<T>(items: T[], styleOf: (item: T) => string, firstStyle?: string) {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(styleOf(item), [...(groups.get(styleOf(item)) ?? []), item])
  return [...groups.entries()].sort(([a], [b]) => (a === firstStyle ? -1 : b === firstStyle ? 1 : a.localeCompare(b, 'es')))
}
