import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'

type PasswordInputProps = Omit<ComponentProps<'input'>, 'type' | 'ref'> & {
  visibilityLabel: string
}

type Selection = { start: number; end: number }

export function PasswordInput({ className, visibilityLabel, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputHadFocus = useRef(false)
  const pendingSelection = useRef<Selection | null>(null)

  // Al cambiar el tipo del campo, algunos navegadores mueven el cursor al final: se devuelve a donde estaba.
  useLayoutEffect(() => {
    const input = inputRef.current
    const selection = pendingSelection.current
    pendingSelection.current = null
    if (input && selection && document.activeElement === input) input.setSelectionRange(selection.start, selection.end)
  }, [visible])

  function toggleVisibility() {
    const input = inputRef.current
    if (input && inputHadFocus.current) {
      if (input.selectionStart !== null && input.selectionEnd !== null) {
        pendingSelection.current = { start: input.selectionStart, end: input.selectionEnd }
      }
      // Dentro del mismo toque, para que el móvil no cierre el teclado si el campo hubiera perdido el foco.
      input.focus({ preventScroll: true })
    }
    inputHadFocus.current = false
    setVisible((current) => !current)
  }

  return (
    <span className="relative block min-w-0">
      <input {...props} ref={inputRef} className={`${className ?? ''} w-full pr-12`} type={visible ? 'text' : 'password'} />
      <button
        className="absolute inset-y-0 right-0 grid min-w-11 place-items-center text-muted hover:text-ink"
        type="button"
        aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${visibilityLabel}`}
        onPointerDown={() => { inputHadFocus.current = document.activeElement === inputRef.current }}
        // Sin esto, el botón se queda el foco, el campo lo pierde y el móvil cierra el teclado.
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggleVisibility}
      >
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible ? <path d="M4 4l16 16" /> : null}
        </svg>
      </button>
    </span>
  )
}
