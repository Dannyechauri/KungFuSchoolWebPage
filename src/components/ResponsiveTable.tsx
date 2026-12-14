import type { CSSProperties } from 'react'

// Listas que en el ordenador se ven como una tabla (columnas alineadas y cerca unas de otras, con
// cabecera) y en el móvil siguen como siempre. Cada fila usa `tableRowClass` y `tableColumns(...)`;
// lo que en el móvil va agrupado en un bloque puede llevar `lg:contents` para repartirse en columnas.

/** Columnas de la tabla (valor de grid-template-columns), compartidas por la cabecera y las filas. */
export function tableColumns(template: string): CSSProperties {
  return { '--table-cols': template } as CSSProperties
}

/** Clases de una fila: en el ordenador, rejilla con las columnas de la tabla. */
export const tableRowClass = 'lg:grid lg:[grid-template-columns:var(--table-cols)] lg:items-center lg:gap-x-5'

/** Cabecera de la tabla: solo en el ordenador. */
export function TableHead({ columns, template, className = '' }: { columns: string[]; template: string; className?: string }) {
  return (
    <div className={`hidden border-b border-line pb-2 text-xs font-black uppercase tracking-[0.08em] text-muted ${tableRowClass} ${className}`} style={tableColumns(template)} aria-hidden="true">
      {columns.map((column, index) => <span key={`${column}-${index}`}>{column}</span>)}
    </div>
  )
}
