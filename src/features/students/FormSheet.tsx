import type { ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { BeltMark } from './BeltMark'

export type FormDetail = {
  name: string
  style?: string | null
  description?: string | null
  /** Cinturón de la forma en el currículum; sin él, no se pinta la marca. */
  belt?: { name: string; color?: string | null; kind?: string | null } | null
  /** Línea final: cuándo la aprendió o su avance. */
  note?: string | null
}

/** Nombre de una forma que se puede tocar para ver su descripción: igual en Mi ficha y en la del alumno. */
export function FormName({ name, onOpen, children }: { name: string; onOpen: () => void; children?: ReactNode }) {
  return (
    <button className="block min-w-0 max-w-full cursor-pointer text-left" type="button" aria-label={`Ver descripción de ${name}`} onClick={onOpen}>
      <strong className="block text-ink underline decoration-ink/30 decoration-dotted underline-offset-4">{name}</strong>
      {children}
    </button>
  )
}

/** La ficha de una forma: estilo, cinturón y descripción; en Gestión, también lo que se puede hacer con ella. */
export function FormSheet({ form, onClose, children }: { form: FormDetail; onClose: () => void; children?: ReactNode }) {
  return (
    <Sheet title={form.name} onClose={onClose}>
      <div className="flex items-center gap-2 text-sm text-muted">
        {form.belt ? <BeltMark color={form.belt.color} className="size-4 shrink-0 ring-1 ring-ink/15" /> : null}
        <span>
          {form.style ? <strong className="block">{form.style}</strong> : null}
          {form.belt ? <span className="block">{form.belt.name}{form.belt.kind ? ` · ${form.belt.kind}` : ''}</span> : null}
        </span>
      </div>
      {form.description
        ? <p className="m-0 whitespace-pre-wrap text-sm text-ink">{form.description}</p>
        : <p className="m-0 text-sm text-muted">Esta forma todavía no tiene descripción.</p>}
      {form.note ? <p className="m-0 text-xs text-muted">{form.note}</p> : null}
      {children}
    </Sheet>
  )
}
