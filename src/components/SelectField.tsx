import type { SelectHTMLAttributes } from 'react'

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  wrapperClassName?: string
  /** Si se da y hay algo elegido, sale una ✕ en lugar de la flecha para quitar el filtro de un toque. */
  onClear?: () => void
}

export function SelectField({ children, className = '', wrapperClassName = '', onClear, ...props }: SelectFieldProps) {
  const clearable = Boolean(onClear) && props.value !== undefined && props.value !== ''
  return (
    <span className={`relative block min-w-0 ${wrapperClassName}`}>
      <select
        {...props}
        className={`min-h-11 w-full appearance-none rounded-soft border border-line bg-white px-3 pr-10 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red disabled:cursor-not-allowed disabled:opacity-60 ${clearable ? 'border-red/50 font-bold' : ''} ${className}`}
      >
        {children}
      </select>
      {clearable ? (
        <button className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-base font-bold text-red-dark hover:bg-red/10" type="button" onClick={onClear} aria-label={`Quitar filtro${props['aria-label'] ? ` de ${String(props['aria-label']).toLowerCase()}` : ''}`}>✕</button>
      ) : (
        <svg className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  )
}
