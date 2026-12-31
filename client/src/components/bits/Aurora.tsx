import type { CSSProperties, ReactNode } from 'react'

export interface AuroraProps {
  readonly colorStops?: readonly string[]
  readonly amplitude?: number
  readonly blend?: number
  readonly speed?: number
  readonly height?: number
  readonly opacity?: number
  readonly className?: string
  readonly style?: CSSProperties
}

export function Aurora(_props: AuroraProps): ReactNode {
  void _props
  return null
}
