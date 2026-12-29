import { motion, useReducedMotion } from 'motion/react'
import { useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export interface SegmentOption<T extends string> {
  readonly value: T
  readonly label: string
}

export interface RubberSegmentProps<T extends string> {
  readonly options: readonly SegmentOption<T>[]
  readonly value: T
  readonly onChange: (value: T) => void
  readonly ariaLabel?: string
  readonly role?: 'group' | 'tablist'
  readonly size?: 'sm' | 'md' | 'lg'
  readonly className?: string
}

/**
 * Tactile pill segmented control with a spring-animated sliding active thumb.
 */
export function RubberSegment<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Options',
  role = 'group',
  size = 'sm',
  className = '',
}: RubberSegmentProps<T>): ReactNode {
  const layoutId = useId()
  const reduced = useReducedMotion()
  const isTablist = role === 'tablist'
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (!isTablist || options.length === 0) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % options.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + options.length) % options.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = options.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    const targetOption = options[nextIndex]
    if (targetOption !== undefined) {
      onChange(targetOption.value)
      buttonRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={[
        'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-surface-muted/80 p-1 backdrop-blur-sm no-scrollbar',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((option, index) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el
            }}
            type="button"
            role={isTablist ? 'tab' : undefined}
            tabIndex={isTablist ? (active ? 0 : -1) : undefined}
            aria-selected={isTablist ? active : undefined}
            aria-pressed={isTablist ? undefined : active}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={[
              'relative z-0 shrink-0 rounded-full font-geist whitespace-nowrap font-semibold uppercase tracking-wider transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              size === 'sm'
                ? 'min-h-9 px-3 py-1.5 text-[11px] sm:min-h-8 sm:py-1'
                : size === 'md'
                  ? 'min-h-10 px-4 py-1.5 text-xs'
                  : 'min-h-11 px-4 py-2 text-sm',
              active ? 'text-foreground' : 'text-foreground-muted hover:text-foreground',
            ].join(' ')}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 }
                }
                className="absolute inset-0 -z-10 rounded-full border border-line-strong bg-surface-elevated shadow-sm"
                aria-hidden="true"
              />
            ) : null}
            <span className="relative z-10">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
