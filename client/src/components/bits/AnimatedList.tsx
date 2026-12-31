import type { ReactNode } from 'react'

export interface AnimatedListProps {
  readonly children: ReactNode
  readonly className?: string
}

export interface AnimatedListItemProps {
  readonly children: ReactNode
  readonly index?: number
  readonly className?: string
}

export function AnimatedList({ children, className = '' }: AnimatedListProps): ReactNode {
  return <div className={className}>{children}</div>
}

export function AnimatedListItem({
  children,
  className = '',
}: AnimatedListItemProps): ReactNode {
  return <div className={className}>{children}</div>
}
