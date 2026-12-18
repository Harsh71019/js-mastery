import { useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'

export interface BorderGlowProps {
  readonly children: ReactNode
  readonly className?: string
  readonly glowColor?: string
}

/**
 * React Bits BorderGlow container: a radial edge highlight tracks the cursor
 * around the panel perimeter.
 */
export function BorderGlow({
  children,
  className = '',
  glowColor = 'var(--color-accent)',
}: BorderGlowProps): ReactNode {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  function handleMouseMove(event: MouseEvent<HTMLDivElement>): void {
    const rect = event.currentTarget.getBoundingClientRect()
    setPos({ x: event.clientX - rect.left, y: event.clientY - rect.top })
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos(null)}
      className="relative rounded-3xl p-[1px] transition-shadow duration-300"
      style={{
        background:
          pos !== null
            ? `radial-gradient(480px circle at ${pos.x}px ${pos.y}px, color-mix(in srgb, ${glowColor} 55%, transparent), var(--color-line) 65%)`
            : 'var(--color-line)',
      }}
    >
      <div
        className={[
          'glass-card relative h-full w-full rounded-[calc(1.5rem-1px)] border-0',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </div>
    </div>
  )
}
