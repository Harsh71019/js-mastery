import React, { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

type ToastVariant = 'success' | 'error'

interface ToastProps {
  readonly message: string
  readonly variant: ToastVariant
  readonly onDismiss: () => void
  readonly durationMs?: number
}

const BORDER_STYLE: Record<ToastVariant, string> = {
  success: 'border-accent-green/35 shadow-[0_0_20px_rgba(45,212,160,0.16)]',
  error:   'border-accent-red/35 shadow-[0_0_20px_rgba(251,95,120,0.16)]',
}

const PREFIX: Record<ToastVariant, string> = {
  success: 'Success',
  error:   'Error',
}

const TEXT_COLOR: Record<ToastVariant, string> = {
  success: 'text-accent-green',
  error:   'text-accent-red',
}

export const Toast = ({
  message,
  variant,
  onDismiss,
  durationMs = 3500,
}: ToastProps): React.JSX.Element => {
  const [isVisible, setIsVisible] = useState(false)
  const onDismissRef = useRef(onDismiss)

  useEffect(() => {
    onDismissRef.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    const showTimer = requestAnimationFrame(() => setIsVisible(true))
    const hideTimer = setTimeout(() => setIsVisible(false), Math.max(0, durationMs - 300))
    const dismissTimer = setTimeout(() => onDismissRef.current(), durationMs)

    return () => {
      cancelAnimationFrame(showTimer)
      clearTimeout(hideTimer)
      clearTimeout(dismissTimer)
    }
  }, [durationMs])

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={`
        fixed top-20 right-4 sm:right-6 z-[250]
        glass-card rounded-2xl px-5 py-4 w-[min(340px,calc(100vw-2rem))]
        transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none
        ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-12 opacity-0'}
        ${BORDER_STYLE[variant]}
      `}
    >
      <div className="flex flex-col gap-2 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${variant === 'success' ? 'bg-accent-green' : 'bg-accent-red'} animate-pulse motion-reduce:animate-none`} aria-hidden="true" />
            <span className={`text-[10px] font-bold uppercase tracking-[0.18em] font-geist ${TEXT_COLOR[variant]}`}>
              {PREFIX[variant]}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDismissRef.current()}
            aria-label="Dismiss notification"
            className="grid h-6 w-6 place-items-center rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
        <p className="text-foreground text-xs font-medium leading-relaxed">
          {message}
        </p>
        <div className="mt-1 h-0.5 w-full bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-current transition-all ease-linear motion-reduce:transition-none rounded-full"
            style={{
              width: isVisible ? '0%' : '100%',
              transitionDuration: `${durationMs}ms`,
              color: variant === 'success' ? 'var(--color-accent-green)' : 'var(--color-accent-red)',
            }}
          />
        </div>
      </div>
    </div>
  )
}
