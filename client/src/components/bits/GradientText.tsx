import type { ReactNode } from 'react'

export interface GradientTextProps {
  readonly children: ReactNode
  readonly className?: string
  readonly colors?: readonly string[]
  readonly animationSpeed?: number
}

/**
 * Animated gradient text inspired by React Bits GradientText.
 */
export function GradientText({
  children,
  className = '',
  colors = ['var(--color-accent)', 'var(--color-accent-green)', 'var(--color-accent-purple)', 'var(--color-accent)'],
  animationSpeed,
}: GradientTextProps): ReactNode {
  return (
    <span
      className={[
        'inline-block bg-clip-text text-transparent animate-gradient-shift motion-reduce:animate-none',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        backgroundImage: `linear-gradient(90deg, ${colors.join(', ')})`,
        backgroundSize: '200% 100%',
        ...(animationSpeed ? { animationDuration: `${animationSpeed}s` } : {}),
      }}
    >
      {children}
    </span>
  )
}
