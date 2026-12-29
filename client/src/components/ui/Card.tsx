import React from 'react'
import { SpotlightCard } from '@/components/bits'

interface CardProps {
  readonly children: React.ReactNode
  readonly className?: string
  readonly hoverable?: boolean
  readonly onClick?: () => void
  readonly style?: React.CSSProperties
  readonly spotlightColor?: string
}

export const Card = ({
  children,
  className = '',
  hoverable = false,
  onClick,
  style,
  spotlightColor,
}: CardProps): React.JSX.Element => {
  const isInteractive = Boolean(onClick) || hoverable

  const buttonProps: Record<string, unknown> = onClick ? { type: 'button' } : {}

  return (
    <SpotlightCard
      as={onClick ? 'button' : 'div'}
      onClick={onClick}
      style={style}
      hoverable={isInteractive}
      spotlightColor={spotlightColor ?? 'var(--color-accent)'}
      className={`
        rounded-3xl group/card
        ${onClick ? 'text-left cursor-pointer w-full active-press' : ''}
        ${className}
      `}
      {...buttonProps}
    >
      {children}
    </SpotlightCard>
  )
}
