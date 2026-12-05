import type { ReactNode } from 'react'

type PanelCardProps = {
  children: ReactNode
  className?: string
}

export function PanelCard({ children, className = '' }: PanelCardProps) {
  return <article className={`min-w-0 rounded-panel border border-line bg-paper shadow-sm ${className}`}>{children}</article>
}
