import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { LayoutDashboard, Code2, HelpCircle, CalendarDays, MoreHorizontal } from 'lucide-react'

interface MobileTabBarProps {
  readonly moreOpen: boolean
  readonly onOpenDrawer: () => void
}

const PRIMARY_TABS = [
  { to: '/', label: 'Dash', icon: <LayoutDashboard size={17} /> },
  { to: '/daily', label: 'Daily', icon: <CalendarDays size={17} /> },
  { to: '/problems', label: 'Problems', icon: <Code2 size={17} /> },
  { to: '/quiz', label: 'Quiz', icon: <HelpCircle size={17} /> },
] as const

const SECONDARY_ROUTES = ['/study-plans', '/lists', '/review', '/patterns', '/insights', '/progress', '/stats', '/telemetry']

export const MobileTabBar = ({ moreOpen, onOpenDrawer }: MobileTabBarProps): React.JSX.Element => {
  const location = useLocation()
  const prefersReducedMotion = useReducedMotion()
  const isMoreActive = SECONDARY_ROUTES.some((route) => location.pathname.startsWith(route))
  const pillTransition = prefersReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 32 }

  return (
    <div className="lg:hidden pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="Mobile Bottom Navigation"
        className="glass-card pointer-events-auto mx-auto flex h-15 max-w-md items-center justify-around rounded-full px-2 shadow-2xl"
      >
        {PRIMARY_TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center flex-1 h-12 rounded-full gap-0.5 transition-all duration-200 select-none cursor-pointer ${
                isActive ? 'text-foreground' : 'text-foreground-muted hover:text-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={pillTransition}
                    className="absolute inset-x-1.5 inset-y-1 -z-10 rounded-full border border-line-strong bg-surface-elevated/90 shadow-glow-sm"
                  />
                )}
                <span
                  className={`shrink-0 transition-transform duration-200 ${
                    isActive ? 'scale-105 text-accent' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`font-geist text-[9px] font-bold tracking-wider uppercase ${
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
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={`relative flex flex-col items-center justify-center flex-1 h-12 rounded-full gap-0.5 transition-all duration-200 select-none cursor-pointer ${
            isMoreActive ? 'text-foreground' : 'text-foreground-muted hover:text-foreground'
          }`}
        >
          {isMoreActive && (
            <motion.span
              layoutId="mobile-tab-pill"
              transition={pillTransition}
              className="absolute inset-x-1.5 inset-y-1 -z-10 rounded-full border border-line-strong bg-surface-elevated/90 shadow-glow-sm"
            />
          )}
          <span
            className={`shrink-0 transition-transform duration-200 ${
              isMoreActive ? 'scale-105 text-accent' : ''
            }`}
          >
            <MoreHorizontal size={17} />
          </span>
          <span
            className={`font-geist text-[9px] font-bold tracking-wider uppercase ${
              isMoreActive ? 'text-foreground' : 'text-foreground-muted'
            }`}
          >
            More
          </span>
        </button>
      </nav>
    </div>
  )
}
