import { useCallback, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

export interface BorderGlowProps {
  readonly children: ReactNode
  readonly className?: string
  readonly glowColor?: string
}

/**
 * React Bits BorderGlow container: a radial edge highlight tracks the cursor
 * around the panel perimeter via direct DOM ref updates (zero React re-renders).
 */
export function BorderGlow({
  children,
  className = '',
  glowColor = 'var(--color-accent)',
}: BorderGlowProps): ReactNode {
  const glowRef = useRef<HTMLSpanElement>(null)

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const glow = glowRef.current
      if (glow === null) return
      const rect = event.currentTarget.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      glow.style.background = `radial-gradient(480px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, color-mix(in srgb, ${glowColor} 55%, transparent), transparent 65%)`
      glow.style.opacity = '1'
    },
    [glowColor],
  )

  const handlePointerLeave = useCallback(() => {
    if (glowRef.current !== null) glowRef.current.style.opacity = '0'
  }, [])

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative rounded-3xl p-[1px] transition-shadow duration-300"
      style={{ background: 'var(--color-line)' }}
    >
      <span
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 motion-reduce:hidden"
      />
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
