import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export interface BreadcrumbItem {
  readonly label: string
  readonly path?: string
  readonly active?: boolean
}

interface TechnicalBreadcrumbsProps {
  readonly items: readonly BreadcrumbItem[]
  readonly className?: string
}

export const TechnicalBreadcrumbs = ({ items, className = '' }: TechnicalBreadcrumbsProps): React.JSX.Element => {
  const navigate = useNavigate()

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 overflow-hidden ${className}`}>
      <div className="flex items-center gap-1.5 min-w-0">
        {items.map((item, idx) => (
          <React.Fragment key={idx}>
            {item.path && !item.active ? (
              <button
                type="button"
                onClick={() => navigate(item.path!)}
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold font-geist text-foreground-muted hover:text-foreground hover:bg-surface-muted/80 transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                {item.label}
              </button>
            ) : (
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold font-geist truncate ${
                  item.active
                    ? 'bg-surface-elevated/80 border border-line text-foreground'
                    : 'text-foreground-muted'
                }`}
              >
                {item.label}
              </span>
            )}
            {idx < items.length - 1 && (
              <ChevronRight size={12} className="text-foreground-muted/40 shrink-0" aria-hidden="true" />
            )}
          </React.Fragment>
        ))}
      </div>
    </nav>
  )
}
