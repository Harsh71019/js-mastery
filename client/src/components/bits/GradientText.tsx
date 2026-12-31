import type { ReactNode } from 'react'

export interface GradientTextProps {
  readonly children: ReactNode
  readonly className?: string
  readonly colors?: readonly string[]
}

export function GradientText({ children, className = '' }: GradientTextProps): ReactNode {
  return <span className={['inline-block', className].filter(Boolean).join(' ')}>{children}</span>
}
