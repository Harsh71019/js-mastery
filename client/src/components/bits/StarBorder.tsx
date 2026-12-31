'use client'

import React from 'react'

export type StarBorderTheme = 'dark' | 'light'

export type StarBorderHover = 'lap' | 'brighten' | 'reveal' | 'none'

type StarBorderOwnProps = {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
  color?: string
  trailColor?: string
  duration?: number
  thickness?: number
  radius?: number
  trailLength?: number
  stars?: number
  glow?: number
  sparkle?: boolean
  direction?: 'clockwise' | 'counterclockwise'
  hover?: StarBorderHover
  clickPulse?: boolean
  theme?: StarBorderTheme
  backgroundColor?: string
  textColor?: string
  borderColor?: string
}

export type StarBorderProps<T extends React.ElementType = 'button'> = StarBorderOwnProps & {
  as?: T
} & Omit<React.ComponentPropsWithoutRef<T>, keyof StarBorderOwnProps | 'as'>

const StarBorder = <T extends React.ElementType = 'button'>({
  as,
  children,
  className = '',
  style,
  color,
  trailColor,
  duration,
  thickness,
  radius,
  trailLength,
  stars,
  glow,
  sparkle,
  direction,
  hover,
  clickPulse,
  theme,
  backgroundColor,
  textColor,
  borderColor,
  ...rest
}: StarBorderProps<T>): React.ReactNode => {
  void color
  void trailColor
  void duration
  void thickness
  void radius
  void trailLength
  void stars
  void glow
  void sparkle
  void direction
  void hover
  void clickPulse
  void theme
  void backgroundColor
  void textColor
  void borderColor
  const tag = as || 'button'
  const Component = tag as unknown as React.FC<Record<string, unknown>>

  return (
    <Component
      className={className}
      style={style}
      {...(tag === 'button' && (rest as { type?: string }).type === undefined
        ? { type: 'button' }
        : null)}
      {...rest}
    >
      {children}
    </Component>
  )
}

export default StarBorder
