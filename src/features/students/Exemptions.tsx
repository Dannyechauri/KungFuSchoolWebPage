import type { ElectiveSlot, Exemption } from './electivesApi'

/** Obligatorias de las que la escuela ha eximido al alumno: a la vista, pero sin pedirlas. */
export function ExemptedForms({ items, label }: { items: (Exemption & { belt?: string })[]; label: string }) {
  if (!items.length) return null
  return (
    <ul className="m-0 list-none divide-y divide-line p-0 text-sm" aria-label={label}>
      {items.map((item) => (
        <li key={item.formId} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0 text-muted">
            <span className="block">{item.name}</span>
            {item.belt ? <span className="block text-xs">{item.belt}</span> : null}
          </span>
          <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs font-bold text-muted">Eximida</span>
        </li>
      ))}
    </ul>
  )
}

/** Por qué el cinturón pide más optativas de lo normal. */
export function ExemptionNote({ slot }: { slot: ElectiveSlot | undefined }) {
  const names = (slot?.exemptions ?? []).map((item) => item.name)
  if (!names.length) return null
  return <p className="m-0 py-1 text-xs text-muted">{`Incluye ${names.length} más en lugar de ${names.join(', ')}.`}</p>
}
