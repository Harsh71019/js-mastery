import type { ReactNode } from 'react'

export interface ShinyTextProps {
  readonly text: string
  readonly className?: string
}

export function ShinyText({ text, className = '' }: ShinyTextProps): ReactNode {
  return <span className={['inline-block', className].filter(Boolean).join(' ')}>{text}</span>
}
