import type { ReactNode } from 'react'

export interface BlurTextProps {
  readonly text: string
  readonly className?: string
  readonly delay?: number
}

export function BlurText({ text, className = '' }: BlurTextProps): ReactNode {
  return <span className={['inline-block', className].filter(Boolean).join(' ')}>{text}</span>
}
