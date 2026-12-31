import type { ReactNode } from 'react'

export interface BorderGlowProps {
  readonly children: ReactNode
  readonly className?: string
  readonly glowColor?: string
}

export function BorderGlow({ children, className = '' }: BorderGlowProps): ReactNode {
  return (
    <div
      className={['bg-panel border border-line rounded-xl', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  )
}
