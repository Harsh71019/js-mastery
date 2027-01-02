import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, Code2, HelpCircle, CalendarDays, MoreHorizontal } from 'lucide-react'

interface MobileTabBarProps {
  readonly onOpenDrawer: () => void
}

const PRIMARY_TABS = [
  { to: '/', label: 'Dash', icon: <LayoutDashboard size={17} /> },
  { to: '/daily', label: 'Daily', icon: <CalendarDays size={17} /> },
  { to: '/problems', label: 'Problems', icon: <Code2 size={17} /> },
  { to: '/quiz', label: 'Quiz', icon: <HelpCircle size={17} /> },
] as const

const SECONDARY_ROUTES = ['/build', '/mock-interview', '/study-plans', '/lists', '/review', '/patterns', '/insights', '/progress', '/stats', '/telemetry']

export const MobileTabBar = ({ onOpenDrawer }: MobileTabBarProps): React.JSX.Element => {
  const location = useLocation()
  const isMoreActive = SECONDARY_ROUTES.some((route) => location.pathname.startsWith(route))

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-muted pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex h-14 max-w-lg items-center justify-around px-1">
        {PRIMARY_TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center flex-1 h-11 rounded-lg gap-0.5 transition-colors select-none cursor-pointer ${
                isActive
                  ? 'border border-line-strong bg-surface-elevated text-foreground'
                  : 'border border-transparent text-foreground-muted hover:text-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`shrink-0 ${isActive ? 'text-accent' : ''}`}>
                  {item.icon}
                </span>
                <span
                  className={`font-geist text-[9px] font-semibold tracking-wider uppercase ${
                    isActive ? 'text-foreground' : 'text-foreground-muted'
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={onOpenDrawer}
          className={`relative flex flex-col items-center justify-center flex-1 h-11 rounded-lg gap-0.5 transition-colors select-none cursor-pointer ${
            isMoreActive
              ? 'border border-line-strong bg-surface-elevated text-foreground'
              : 'border border-transparent text-foreground-muted hover:text-foreground'
          }`}
        >
          <span className={`shrink-0 ${isMoreActive ? 'text-accent' : ''}`}>
            <MoreHorizontal size={17} />
          </span>
          <span
            className={`font-geist text-[9px] font-semibold tracking-wider uppercase ${
              isMoreActive ? 'text-foreground' : 'text-foreground-muted'
            }`}
          >
            More
          </span>
        </button>
      </div>
    </nav>
  )
}
