import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export interface CountUpProps {
  readonly value: number
  readonly format?: (value: number) => string
  readonly durationMs?: number
  readonly className?: string
}

/**
 * Smooth cubic ease-out numeric counter.
 * Falls back immediately to the target value when prefers-reduced-motion is set.
 */
export function CountUp({
  value,
  format = (n) => String(Math.round(n)),
  durationMs = 550,
  className,
}: CountUpProps): ReactNode {
  const [display, setDisplay] = useState<number>(value)
  const previousRef = useRef<number>(value)

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const startValue = previousRef.current
    previousRef.current = value

    if (startValue === value || prefersReduced || typeof requestAnimationFrame !== 'function') {
      return
    }

    let rafId = 0
    const startTime = performance.now()

    const tick = (now: number): void => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = startValue + (value - startValue) * eased
      setDisplay(progress >= 1 ? value : current)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [value, durationMs, prefersReduced])

  const shown = prefersReduced ? value : display
  return <span className={className}>{format(shown)}</span>
}
