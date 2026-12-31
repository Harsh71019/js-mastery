import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export interface PillNavItem {
  readonly to: string
  readonly label: string
  readonly icon?: ReactNode
  readonly matchPrefix?: boolean
}

export interface PillNavProps {
  readonly items: readonly PillNavItem[]
  readonly activePath: string
  readonly ariaLabel?: string
  readonly className?: string
}

function isNavActive(activePath: string, item: PillNavItem): boolean {
  if (item.to === '/') return activePath === '/'
  if (item.matchPrefix === false) return activePath === item.to
  return activePath === item.to || activePath.startsWith(`${item.to}/`)
}

export function PillNav({
  items,
  activePath,
  ariaLabel = 'Top navigation',
  className = '',
}: PillNavProps): ReactNode {
  return (
    <nav
      aria-label={ariaLabel}
      className={[
        'inline-flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const active = isNavActive(activePath, item)

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={[
              'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              active
                ? 'border-line-strong bg-surface-elevated text-foreground'
                : 'border-transparent text-foreground-muted hover:bg-surface-elevated/60 hover:text-foreground',
            ].join(' ')}
          >
            {item.icon ? (
              <span
                className={active ? 'text-accent' : 'text-foreground-muted'}
                aria-hidden="true"
              >
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
