/** Bicho minimal para «Avisar de un fallo». */
export function BugIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 7.5a3 3 0 0 1 6 0" /><rect x="7" y="8" width="10" height="12" rx="5" /><path d="M12 12v8M4 13h3M17 13h3M5 8.5 7.5 10M19 8.5 16.5 10M5 18.5l2.3-1.5M19 18.5l-2.3-1.5" />
    </svg>
  )
}
