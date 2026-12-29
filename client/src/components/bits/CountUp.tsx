import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

export interface CountUpProps {
  readonly value: number
  readonly from?: number
  readonly format?: (value: number) => string
  readonly durationMs?: number
  readonly className?: string
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const mq = window.matchMedia(REDUCED_MOTION_QUERY)
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

function getReducedMotionServerSnapshot(): boolean {
  return false
}

/**
 * Smooth cubic ease-out numeric counter.
 * Falls back immediately to the target value when prefers-reduced-motion is set.
 */
export function CountUp({
  value,
  from,
  format = (n) => String(Math.round(n)),
  durationMs = 550,
  className,
}: CountUpProps): ReactNode {
  const initial = from !== undefined ? from : value
  const [display, setDisplay] = useState<number>(initial)
  const previousRef = useRef<number>(initial)
  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  )

  useEffect(() => {
    const startValue = previousRef.current
    previousRef.current = value

    if (
      startValue === value ||
      prefersReduced ||
      durationMs <= 0 ||
      typeof requestAnimationFrame !== 'function'
    ) {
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

  const shown = prefersReduced || durationMs <= 0 ? value : display
  return <span className={className}>{format(shown)}</span>
}
