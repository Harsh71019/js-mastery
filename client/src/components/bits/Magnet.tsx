import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export interface MagnetProps {
  children: ReactNode
  padding?: number
  disabled?: boolean
  magnetStrength?: number
  className?: string
  wrapperClassName?: string
}

const ACTIVE_TRANSITION = 'transform 0.2s cubic-bezier(0.23, 1, 0.32, 1)'
const INACTIVE_TRANSITION = 'transform 0.5s cubic-bezier(0.23, 1, 0.32, 1)'

/**
 * React Bits Magnet: subtle cursor-following magnetic pull using direct DOM
 * ref transforms (zero React re-renders on pointer movement). Automatically
 * disabled under prefers-reduced-motion: reduce and (hover: none) devices.
 */
export function Magnet({
  children,
  padding = 32,
  disabled = false,
  magnetStrength = 6,
  className = '',
  wrapperClassName = '',
}: MagnetProps): ReactNode {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const wrapper = wrapperRef.current
    const inner = innerRef.current
    if (wrapper === null || inner === null) return undefined

    const reset = (): void => {
      inner.style.transition = INACTIVE_TRANSITION
      inner.style.transform = 'translate3d(0px, 0px, 0)'
    }

    if (disabled) {
      reset()
      return undefined
    }

    const reducedMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    const noHoverMq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(hover: none)') : null

    let blocked = (reducedMq?.matches ?? false) || (noHoverMq?.matches ?? false)
    let isActive = false
    const strength = Math.max(1, magnetStrength)

    const updateBlocked = (): void => {
      blocked = (reducedMq?.matches ?? false) || (noHoverMq?.matches ?? false)
      if (blocked && isActive) {
        isActive = false
        reset()
      }
    }

    const onMouseMove = (event: MouseEvent): void => {
      if (blocked) return
      const rect = wrapper.getBoundingClientRect()
      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height / 2
      const distX = Math.abs(centerX - event.clientX)
      const distY = Math.abs(centerY - event.clientY)

      if (distX < rect.width / 2 + padding && distY < rect.height / 2 + padding) {
        isActive = true
        const offsetX = (event.clientX - centerX) / strength
        const offsetY = (event.clientY - centerY) / strength
        inner.style.transition = ACTIVE_TRANSITION
        inner.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0)`
      } else if (isActive) {
        isActive = false
        reset()
      }
    }

    const onMouseLeaveWindow = (): void => {
      if (isActive) {
        isActive = false
        reset()
      }
    }

    reducedMq?.addEventListener?.('change', updateBlocked)
    noHoverMq?.addEventListener?.('change', updateBlocked)
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('mouseleave', onMouseLeaveWindow)

    return () => {
      reducedMq?.removeEventListener?.('change', updateBlocked)
      noHoverMq?.removeEventListener?.('change', updateBlocked)
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseleave', onMouseLeaveWindow)
      inner.style.transform = 'translate3d(0px, 0px, 0)'
      inner.style.transition = ''
    }
  }, [disabled, magnetStrength, padding])

  return (
    <div
      ref={wrapperRef}
      className={['relative inline-block', wrapperClassName].filter(Boolean).join(' ')}
    >
      <div
        ref={innerRef}
        className={['will-change-transform motion-reduce:transform-none!', className]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </div>
    </div>
  )
}
