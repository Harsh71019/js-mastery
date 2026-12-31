import type { ReactNode } from 'react'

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

export function RubberSegment<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Options',
  role = 'group',
  size = 'sm',
  className = '',
}: RubberSegmentProps<T>): ReactNode {
  const isTablist = role === 'tablist'

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={[
        'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-line bg-surface-muted p-1 no-scrollbar',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role={isTablist ? 'tab' : undefined}
            aria-selected={isTablist ? active : undefined}
            aria-pressed={isTablist ? undefined : active}
            onClick={() => onChange(option.value)}
            className={[
              'shrink-0 cursor-pointer rounded-md border font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              size === 'sm'
                ? 'px-3 py-1.5 text-xs'
                : size === 'md'
                  ? 'px-3.5 py-1.5 text-xs'
                  : 'px-4 py-2 text-sm',
              active
                ? 'border-line-strong bg-surface-elevated text-foreground'
                : 'border-transparent text-foreground-muted hover:text-foreground',
            ].join(' ')}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
