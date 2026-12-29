import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

export interface DecryptedTextProps {
  text: string
  speed?: number
  maxIterations?: number
  sequential?: boolean
  animateOn?: 'view' | 'hover' | 'both'
  className?: string
  encryptedClassName?: string
}

interface Glyph {
  readonly char: string
  readonly revealed: boolean
}

const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'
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

function randomGlyph(): string {
  return CHARSET[Math.floor(Math.random() * CHARSET.length)] ?? '*'
}

function buildFrame(text: string, revealedCount: number): readonly Glyph[] {
  const result: Glyph[] = []
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? ''
    if (ch === ' ' || i < revealedCount) {
      result.push({ char: ch, revealed: true })
    } else {
      result.push({ char: randomGlyph(), revealed: false })
    }
  }
  return result
}

/**
 * React Bits DecryptedText: character-scramble decryption reveal triggered
 * on viewport entry and/or hover. Immediately renders plain text under
 * prefers-reduced-motion: reduce.
 */
export function DecryptedText({
  text,
  speed = 45,
  maxIterations = 10,
  sequential = true,
  animateOn = 'view',
  className = '',
  encryptedClassName = '',
}: DecryptedTextProps): ReactNode {
  const wrapperRef = useRef<HTMLSpanElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const hasViewedRef = useRef(false)
  const [glyphs, setGlyphs] = useState<readonly Glyph[] | null>(null)
  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  )

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const startScramble = useCallback(() => {
    if (prefersReduced || text.length === 0) return
    stop()

    const stepMs = Math.max(16, speed)
    const iterations = Math.max(1, Math.round(maxIterations))
    let tick = 0
    let revealedCount = 0

    setGlyphs(buildFrame(text, 0))

    timerRef.current = setInterval(() => {
      tick += 1
      if (sequential) {
        if (tick >= iterations) {
          revealedCount = text.length
        } else {
          revealedCount = Math.floor((tick / iterations) * text.length)
        }
        if (revealedCount >= text.length) {
          stop()
          setGlyphs(null)
          return
        }
        setGlyphs(buildFrame(text, revealedCount))
      } else {
        if (tick >= iterations) {
          stop()
          setGlyphs(null)
          return
        }
        setGlyphs(buildFrame(text, 0))
      }
    }, stepMs)
  }, [maxIterations, prefersReduced, sequential, speed, stop, text])

  useEffect(() => {
    if (prefersReduced) {
      stop()
      return undefined
    }
    if (animateOn !== 'view' && animateOn !== 'both') return undefined
    const node = wrapperRef.current
    if (node === null) return undefined

    if (typeof IntersectionObserver !== 'function') {
      if (!hasViewedRef.current) {
        hasViewedRef.current = true
        const id = setTimeout(startScramble, 0)
        return () => clearTimeout(id)
      }
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting)
        if (visible && !hasViewedRef.current) {
          hasViewedRef.current = true
          startScramble()
          observer.disconnect()
        }
      },
      { threshold: 0.1 },
    )
    observer.observe(node)
    return () => {
      observer.disconnect()
    }
  }, [animateOn, prefersReduced, startScramble, stop])

  useEffect(() => stop, [stop])

  const hoverEnabled = !prefersReduced && (animateOn === 'hover' || animateOn === 'both')
  const activeGlyphs = prefersReduced ? null : glyphs

  return (
    <span
      ref={wrapperRef}
      aria-label={text}
      onMouseEnter={hoverEnabled ? startScramble : undefined}
      onFocus={hoverEnabled ? startScramble : undefined}
      className={['inline-block', className].filter(Boolean).join(' ')}
    >
      <span aria-hidden="true">
        {activeGlyphs === null
          ? text
          : activeGlyphs.map((item, index) => (
              <span
                key={index}
                className={item.revealed ? undefined : encryptedClassName || 'opacity-70'}
              >
                {item.char}
              </span>
            ))}
      </span>
    </span>
  )
}
