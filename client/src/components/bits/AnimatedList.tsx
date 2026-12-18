import { motion, useReducedMotion } from 'motion/react'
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
  index = 0,
  className = '',
}: AnimatedListItemProps): ReactNode {
  const reduced = useReducedMotion()
  const shouldReduce = reduced === true

  return (
    <motion.div
      initial={shouldReduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduce
          ? { duration: 0 }
          : {
              duration: 0.28,
              delay: Math.min(index * 0.04, 0.24),
              ease: [0.16, 1, 0.3, 1],
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  )
}
