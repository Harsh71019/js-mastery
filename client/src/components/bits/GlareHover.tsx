'use client'

import type { CSSProperties, ReactNode } from 'react'

type Variant = 'streak' | 'twin' | 'sheen'
type Mode = 'hover' | 'follow' | 'loop' | 'click'

export interface GlareHoverProps {
  width?: string
  height?: string
  background?: string
  borderRadius?: string
  borderColor?: string
  children?: ReactNode
  glareColor?: string
  glareOpacity?: number
  glareAngle?: number
  glareSize?: number
  softness?: number
  variant?: Variant
  blendMode?: CSSProperties['mixBlendMode']
  rimGlint?: boolean
  mode?: Mode
  transitionDuration?: number
  interval?: number
  playOnce?: boolean
  intro?: boolean
  className?: string
  style?: CSSProperties
}

const GlareHover = ({ children, className = '', style }: GlareHoverProps): ReactNode => (
  <div className={className} style={style}>
    {children}
  </div>
)

export default GlareHover
