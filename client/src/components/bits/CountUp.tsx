import type { ReactNode } from 'react'

export interface CountUpProps {
  readonly value: number
  readonly format?: (value: number) => string
  readonly durationMs?: number
  readonly className?: string
}

export function CountUp({
  value,
  format = (n) => String(Math.round(n)),
  className,
}: CountUpProps): ReactNode {
  return <span className={className}>{format(value)}</span>
}
