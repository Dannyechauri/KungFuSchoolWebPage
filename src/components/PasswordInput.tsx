import { useState, type ComponentProps } from 'react'

type PasswordInputProps = Omit<ComponentProps<'input'>, 'type'> & {
  visibilityLabel: string
}

export function PasswordInput({ className, visibilityLabel, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <span className="relative block min-w-0">
      <input {...props} className={`${className ?? ''} w-full pr-12`} type={visible ? 'text' : 'password'} />
      <button
        className="absolute inset-y-0 right-0 grid min-w-11 place-items-center text-muted hover:text-ink"
        type="button"
        aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${visibilityLabel}`}
        onClick={() => setVisible((current) => !current)}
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
