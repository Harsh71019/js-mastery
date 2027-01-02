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
  const buildExerciseMatch = useMatch('/build/exercise/:id')
  const problemId = problemMatch?.params.id
  const showDesktopTopBar = Boolean(problemId || mockSessionMatch)

  const openSearch = (): void => {
    window.dispatchEvent(new CustomEvent('open-command-palette'))
  }

  return (
    <header
      className={`${
        showDesktopTopBar ? '' : 'lg:hidden '
      }fixed inset-x-0 top-0 z-50 border-b border-line bg-surface-muted pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]`}
    >
      <div
        className={`flex h-13 w-full items-center ${
          problemId ? 'gap-1.5 sm:gap-3 px-2.5 sm:px-4' : 'gap-2 sm:gap-3 px-2.5 sm:px-4'
        }`}
      >
        {/* Left: Menu / Sidebar Toggle & Brand */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="lg:hidden grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu size={16} />
            </button>
          )}

          {showDesktopTopBar && (
            <button
              type="button"
              className="hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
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
            className={`${problemId ? 'hidden lg:flex' : 'flex'} items-center gap-2 shrink-0 rounded-lg pr-1.5 cursor-pointer group`}
          >
            <div className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface-elevated text-accent transition-colors group-hover:border-accent/50">
              <Repeat2 size={14} />
            </div>
            <span className="font-display text-xs sm:text-[13px] font-bold tracking-[0.04em] text-foreground">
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
          ) : buildExerciseMatch?.params.id ? (
            <TechnicalBreadcrumbs
              items={[
                { label: 'Build Hub', path: '/build' },
                { label: buildExerciseMatch.params.id, active: true },
              ]}
              className="hidden sm:flex"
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
            } h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer`}
            title="Search"
            aria-label="Search"
          >
            <Search size={15} />
          </button>

          {/* Desktop Search Button */}
          <button
            type="button"
            onClick={openSearch}
            className="hidden sm:inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-geist text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground cursor-pointer"
            title="Search commands and problems"
          >
            <Search size={13} className="text-foreground-muted" />
            <span>Search</span>
            <kbd className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-foreground-muted uppercase">
              ⌘K
            </kbd>
          </button>

          {/* Appearance Customizer */}
          <AppearancePopover compact={showDesktopTopBar} />

          {/* Streak Pill */}
          {currentStreak > 0 && (
            <div
              title={`${currentStreak} day streak`}
              className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 font-geist text-xs font-semibold text-accent-amber tnum"
            >
              <Flame size={13} />
              <span>{currentStreak}D</span>
            </div>
          )}

          {/* Mastery Pill */}
          <div
            title={`${solvedCount} solved${total > 0 ? ` out of ${total}` : ''}`}
            className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 font-geist text-xs font-semibold text-foreground-muted tnum"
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
