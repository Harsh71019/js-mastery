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
  color: _color,
  trailColor: _trailColor,
  duration: _duration,
  thickness: _thickness,
  radius: _radius,
  trailLength: _trailLength,
  stars: _stars,
  glow: _glow,
  sparkle: _sparkle,
  direction: _direction,
  hover: _hover,
  clickPulse: _clickPulse,
  theme: _theme,
  backgroundColor: _backgroundColor,
  textColor: _textColor,
  borderColor: _borderColor,
  ...rest
}: StarBorderProps<T>): React.ReactNode => {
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
