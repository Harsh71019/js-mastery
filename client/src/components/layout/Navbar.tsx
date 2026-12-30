import React from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { Repeat2, Flame, CheckCircle2, Search, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { AppearancePopover } from '@/components/ui/AppearancePopover'
import { TechnicalBreadcrumbs } from '@/components/ui/TechnicalBreadcrumbs'
import { NavbarProblemSection } from './NavbarProblemSection'

interface NavbarProps {
  readonly collapsed: boolean
  readonly onToggleSidebar: () => void
  readonly onOpenDrawer?: () => void
}

export const Navbar = ({ onOpenDrawer, collapsed, onToggleSidebar }: NavbarProps): React.JSX.Element => {
  const { solvedCount, currentStreak } = useProgress()
  const { total } = useProblemCounts()
  const navigate = useNavigate()

  const problemMatch = useMatch('/problem/:id')
  const mockSessionMatch = useMatch('/mock-interview/:sessionId')
  const problemId = problemMatch?.params.id
  const showDesktopTopBar = Boolean(problemId || mockSessionMatch)

  const openSearch = (): void => {
    window.dispatchEvent(new CustomEvent('open-command-palette'))
  }

  return (
    <header
      className={`${
        showDesktopTopBar ? '' : 'lg:hidden '
      }pointer-events-none fixed inset-x-0 top-0 z-50 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:px-3 pt-[max(0.5rem,env(safe-area-inset-top))]`}
    >
      <div
        className={`pointer-events-auto glass-card mx-auto flex h-13 w-full items-center ${
          problemId ? 'gap-1.5 sm:gap-3.5 px-1.5 sm:px-3.5' : 'gap-2 sm:gap-3.5 px-1.5 sm:px-3.5'
        } rounded-full shadow-2xl`}
      >
        {/* Left: Menu / Sidebar Toggle & Brand */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="lg:hidden grid h-11 w-11 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
              aria-label="Open navigation menu"
            >
              <Menu size={16} />
            </button>
          )}

          {showDesktopTopBar && (
            <button
              type="button"
              className="hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
              onClick={onToggleSidebar}
              aria-expanded={!collapsed}
              title={collapsed ? 'Expand sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="YeetCode home"
            className={`${problemId ? 'hidden lg:flex' : 'flex'} items-center gap-2 shrink-0 rounded-full pr-1.5 cursor-pointer group`}
          >
            <div className="grid h-8 w-8 place-items-center rounded-full border border-line-strong bg-surface-elevated text-accent shadow-sm group-hover:border-accent/50 group-hover:shadow-glow transition-all duration-300">
              <Repeat2 size={14} />
            </div>
            <span className="font-display text-xs sm:text-[13px] font-bold tracking-[0.08em] text-foreground">
              YeetCode
            </span>
          </button>
        </div>

        {showDesktopTopBar && <div className="h-4 w-px bg-line shrink-0 hidden sm:block" />}

        {/* Center Section: Problem Controls or Mock Session Breadcrumbs */}
        <div className="flex-1 min-w-0 flex items-center justify-start overflow-hidden">
          {problemId !== undefined ? (
            <NavbarProblemSection id={problemId} />
          ) : mockSessionMatch?.params.sessionId ? (
            <TechnicalBreadcrumbs
              items={[
                { label: 'Mock / OA', path: '/mock-interview' },
                { label: 'Timed Session', active: true },
              ]}
              className="hidden lg:flex"
            />
          ) : null}
        </div>

        {/* Right Section: Search, Appearance, & Telemetry */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile Search Button (hidden on /problem/:id to keep title readable; search remains in drawer) */}
          <button
            type="button"
            onClick={openSearch}
            className={`${
              problemId ? 'hidden' : 'grid sm:hidden'
            } h-11 w-11 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press`}
            title="Search"
            aria-label="Search"
          >
            <Search size={15} />
          </button>

          {/* Desktop Search Pill */}
          <button
            type="button"
            onClick={openSearch}
            className="hidden sm:inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface-muted/60 px-3.5 text-xs font-geist text-foreground-muted transition-all duration-200 hover:border-line-strong hover:text-foreground cursor-pointer active-press"
            title="Search commands and problems"
          >
            <Search size={13} className="text-foreground-muted" />
            <span>Search</span>
            <kbd className="rounded-full border border-line bg-surface-elevated/80 px-1.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase">
              ⌘K
            </kbd>
          </button>

          {/* Appearance Customizer (Aurora, Accent, Glass Opacity) */}
          <AppearancePopover />

          {/* Streak Pill */}
          {currentStreak > 0 && (
            <div
              title={`${currentStreak} day streak`}
              className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-full border border-accent-amber/25 bg-accent-amber/10 px-3 font-geist text-xs font-bold text-accent-amber tnum"
            >
              <Flame size={13} className="fill-accent-amber/30" />
              <span>{currentStreak}D</span>
            </div>
          )}

          {/* Mastery Pill */}
          <div
            title={`${solvedCount} solved${total > 0 ? ` out of ${total}` : ''}`}
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-full border border-accent-green/25 bg-accent-green/10 px-3 font-geist text-xs font-bold text-foreground-muted tnum"
          >
            <CheckCircle2 size={13} className="text-accent-green" />
            <span className="text-accent-green">{solvedCount}</span>
            {total > 0 && <span className="text-text-tertiary">/{total}</span>}
          </div>
        </div>
      </div>
    </header>
  )
}
