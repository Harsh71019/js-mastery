import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'

export interface AnimatedContentProps {
  children: ReactNode
  distance?: number
  direction?: 'vertical' | 'horizontal'
  reverse?: boolean
  duration?: number
  delay?: number
  className?: string
}

const EASE_OUT_EXPO: readonly [number, number, number, number] = [0.16, 1, 0.3, 1]

/**
 * React Bits AnimatedContent: subtle viewport-triggered fade and translate
 * reveal that automatically disables motion under prefers-reduced-motion.
 */
export function AnimatedContent({
  children,
  distance = 12,
  direction = 'vertical',
  reverse = false,
  duration = 0.35,
  delay = 0,
  className = '',
}: AnimatedContentProps): ReactNode {
  const reduced = useReducedMotion()
  const offset = reverse ? -distance : distance
  const initial =
    direction === 'horizontal' ? { opacity: 0, x: offset } : { opacity: 0, y: offset }

  return (
    <motion.div
      initial={reduced ? false : initial}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              duration,
              delay,
              ease: EASE_OUT_EXPO,
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  )
}
