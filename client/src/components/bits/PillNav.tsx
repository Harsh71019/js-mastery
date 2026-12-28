import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { useId, useState } from 'react'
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

/**
 * React Bits PillNav: floating capsule navigation with spring-animated
 * active pill and subtle cursor-following hover highlight.
 */
export function PillNav({
  items,
  activePath,
  ariaLabel = 'Top navigation',
  className = '',
}: PillNavProps): ReactNode {
  const activeId = useId()
  const hoverId = useId()
  const reduced = useReducedMotion()
  const [hoveredTo, setHoveredTo] = useState<string | null>(null)

  return (
    <nav
      aria-label={ariaLabel}
      onPointerLeave={() => setHoveredTo(null)}
      className={[
        'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-surface-muted/70 p-1 backdrop-blur-md no-scrollbar',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const active = isNavActive(activePath, item)
        const hovered = hoveredTo === item.to && !active

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            onPointerEnter={() => setHoveredTo(item.to)}
            className={[
              'relative z-0 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-geist text-[11px] font-semibold tracking-wide whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              active
                ? 'text-foreground'
                : 'text-foreground-muted hover:text-foreground',
            ].join(' ')}
          >
            {hovered ? (
              <motion.span
                layoutId={hoverId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }
                }
                className="absolute inset-0 -z-20 rounded-full bg-white/[0.06]"
                aria-hidden="true"
              />
            ) : null}

            {active ? (
              <motion.span
                layoutId={activeId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 440, damping: 32, mass: 0.75 }
                }
                className="absolute inset-0 -z-10 rounded-full border border-accent/35 bg-surface-elevated/95 shadow-glow-sm"
                aria-hidden="true"
              />
            ) : null}

            {item.icon ? (
              <span
                className={active ? 'text-accent' : 'text-foreground-muted/80'}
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
