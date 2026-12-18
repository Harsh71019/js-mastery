import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'

export interface LineSidebarItem {
  readonly to: string
  readonly label: string
  readonly icon: ReactNode
}

export interface LineSidebarGroup {
  readonly id: string
  readonly label: string
  readonly accent: string
  readonly items: readonly LineSidebarItem[]
}

export interface LineSidebarProps {
  readonly groups: readonly LineSidebarGroup[]
  readonly activePath: string
  readonly compact?: boolean
  readonly ariaLabel?: string
}

function isPathActive(activePath: string, itemPath: string): boolean {
  if (itemPath === '/') return activePath === '/'
  return activePath === itemPath || activePath.startsWith(`${itemPath}/`)
}

/**
 * React Bits Line Sidebar with cursor-proximity left accent line illumination,
 * subtle hover shift, and a spring-animated active pill capsule.
 */
export function LineSidebar({
  groups,
  activePath,
  compact = false,
  ariaLabel = 'Primary navigation',
}: LineSidebarProps): ReactNode {
  const pillId = useId()
  const reduced = useReducedMotion()
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)

  const flatKeys = groups.flatMap((group) => group.items.map((item) => item.to))
  const hoveredIndex = hoveredKey === null ? -1 : flatKeys.indexOf(hoveredKey)

  return (
    <nav
      aria-label={ariaLabel}
      onPointerLeave={() => setHoveredKey(null)}
      className="flex flex-col gap-3.5"
    >
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-0.5">
          {compact ? (
            <div className="mx-auto my-1 h-px w-6 bg-line" aria-hidden="true" />
          ) : (
            <p className="mb-1 flex items-center gap-2 px-2.5 font-geist text-[10px] font-semibold tracking-[0.14em] text-foreground-muted/70 uppercase">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: group.accent }}
                aria-hidden="true"
              />
              {group.label}
            </p>
          )}

          {group.items.map((item) => {
            const active = isPathActive(activePath, item.to)
            const itemIndex = flatKeys.indexOf(item.to)
            const distance = hoveredIndex === -1 ? 99 : Math.abs(itemIndex - hoveredIndex)
            const proximity =
              distance === 0 ? 1 : distance === 1 ? 0.55 : distance === 2 ? 0.25 : 0

            return (
              <Link
                key={item.to}
                to={item.to}
                title={compact ? item.label : undefined}
                aria-label={compact ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                onPointerEnter={() => setHoveredKey(item.to)}
                className={[
                  'group relative z-0 flex items-center rounded-xl text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  compact ? 'mx-auto h-9 w-9 justify-center' : 'gap-2.5 px-2.5 py-1.5',
                  active
                    ? 'font-semibold text-foreground'
                    : 'text-foreground-muted hover:text-foreground',
                ].join(' ')}
              >
                {!compact ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 rounded-full transition-all duration-200 motion-reduce:transition-none"
                    style={{
                      width: active ? '3px' : proximity > 0 ? '2.5px' : '2px',
                      height: active ? '20px' : `${Math.round(8 + proximity * 12)}px`,
                      backgroundColor: active || proximity > 0 ? group.accent : 'transparent',
                      opacity: active ? 1 : proximity,
                    }}
                  />
                ) : null}

                {active ? (
                  <motion.span
                    layoutId={pillId}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }
                    }
                    className="absolute inset-0 -z-10 rounded-xl border border-line-strong bg-surface-elevated/90 shadow-sm"
                    style={{
                      boxShadow: `0 0 22px color-mix(in srgb, ${group.accent} 22%, transparent)`,
                    }}
                    aria-hidden="true"
                  />
                ) : null}

                <span
                  className="shrink-0 transition-transform duration-200 motion-reduce:transition-none"
                  style={{
                    color: active ? group.accent : undefined,
                    transform:
                      !compact && !reduced && proximity > 0
                        ? `translateX(${(proximity * 3).toFixed(1)}px)`
                        : undefined,
                  }}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>

                {compact ? null : (
                  <span
                    className="truncate transition-transform duration-200 motion-reduce:transition-none"
                    style={{
                      transform:
                        !reduced && proximity > 0
                          ? `translateX(${(proximity * 3).toFixed(1)}px)`
                          : undefined,
                    }}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
