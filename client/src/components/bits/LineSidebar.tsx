import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export interface LineSidebarItem {
  readonly to: string
  readonly label: string
  readonly icon: ReactNode
  readonly exact?: boolean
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

function isPathActive(activePath: string, itemPath: string, exact = false): boolean {
  if (itemPath === '/' || exact) return activePath === itemPath
  return activePath === itemPath || activePath.startsWith(`${itemPath}/`)
}

export function LineSidebar({
  groups,
  activePath,
  compact = false,
  ariaLabel = 'Primary navigation',
}: LineSidebarProps): ReactNode {
  return (
    <nav aria-label={ariaLabel} className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-0.5">
          {compact ? (
            <div className="mx-auto my-1 h-px w-6 bg-line" aria-hidden="true" />
          ) : (
            <p className="mb-1 px-2.5 text-[11px] font-medium tracking-wider text-text-tertiary uppercase">
              {group.label}
            </p>
          )}

          {group.items.map((item) => {
            const active = isPathActive(activePath, item.to, item.exact)

            return (
              <Link
                key={item.to}
                to={item.to}
                title={compact ? item.label : undefined}
                aria-label={compact ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={[
                  'relative flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  compact ? 'mx-auto h-9 w-9 justify-center' : 'gap-2.5 px-2.5 py-1.5',
                  active
                    ? 'bg-surface-elevated text-foreground'
                    : 'text-foreground-muted hover:bg-surface-elevated/60 hover:text-foreground',
                ].join(' ')}
              >
                {active && !compact ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-accent"
                    style={{ backgroundColor: group.accent }}
                  />
                ) : null}

                <span
                  className="shrink-0"
                  style={{ color: active ? group.accent : undefined }}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>

                {compact ? null : <span className="truncate">{item.label}</span>}
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
