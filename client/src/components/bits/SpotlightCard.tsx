import type { ElementType, HTMLAttributes, ReactNode } from 'react'

export type SpotlightCardProps = Readonly<{
  as?: ElementType
  spotlightColor?: string
  spotlightSize?: number
  hoverable?: boolean
  children: ReactNode
}> &
  Omit<HTMLAttributes<HTMLElement>, 'children'>

export function SpotlightCard({
  as: Tag = 'div',
  spotlightColor,
  spotlightSize,
  hoverable = true,
  className = '',
  children,
  ...rest
}: SpotlightCardProps): ReactNode {
  void spotlightColor
  void spotlightSize
  return (
    <Tag
      className={[
        'bg-panel border border-line rounded-xl min-w-0',
        hoverable ? 'transition-colors duration-150 hover:border-line-strong' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  )
}
