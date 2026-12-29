import React from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { Repeat2, Flame, CheckCircle2, Search, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { Magnet } from '@/components/bits'
import { AppearancePopover } from '@/components/ui/AppearancePopover'
import { NavbarProblemSection } from './NavbarProblemSection'
import { NavbarPageSection } from './NavbarPageSection'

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
  const categoryMatch = useMatch('/category/:slug')
  const problemId = problemMatch?.params.id

  const openSearch = (): void => {
    window.dispatchEvent(new CustomEvent('open-command-palette'))
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pl-[max(0.75rem,env(safe-area-inset-left))] sm:pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="pointer-events-auto glass-card mx-auto flex h-13 w-full items-center gap-2 sm:gap-3.5 rounded-full px-2.5 sm:px-3.5 shadow-2xl">
        {/* Left: Menu / Sidebar Toggle & Brand */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="lg:hidden grid h-9 w-9 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
              aria-label="Open navigation menu"
            >
              <Menu size={16} />
            </button>
          )}

          <button
            type="button"
            className="hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
            onClick={onToggleSidebar}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>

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

        <div className="h-4 w-px bg-line shrink-0 hidden sm:block" />

        {/* Center Section: React Bits PillNav or Problem Breadcrumbs */}
        <div className="flex-1 min-w-0 flex items-center justify-center lg:justify-start">
          {problemId !== undefined ? (
            <NavbarProblemSection id={problemId} />
          ) : (
            <NavbarPageSection categorySlug={categoryMatch?.params.slug} />
          )}
        </div>

        {/* Right Section: Search, Appearance, & Telemetry */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile Search Button */}
          <button
            type="button"
            onClick={openSearch}
            className="grid h-9 w-9 place-items-center sm:hidden rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
            title="Search"
            aria-label="Search"
          >
            <Search size={15} />
          </button>

          {/* Desktop Search Pill */}
          <Magnet padding={24} magnetStrength={7} wrapperClassName="hidden sm:inline-flex">
            <button
              type="button"
              onClick={openSearch}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface-muted/60 px-3.5 text-xs font-geist text-foreground-muted transition-all duration-200 hover:border-line-strong hover:text-foreground cursor-pointer active-press"
              title="Search commands and problems"
            >
              <Search size={13} className="text-foreground-muted" />
              <span>Search</span>
              <kbd className="rounded-full border border-line bg-surface-elevated/80 px-1.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase">
                ⌘K
              </kbd>
            </button>
          </Magnet>

          {/* Appearance Customizer (Aurora, Accent, Glass Opacity) */}
          <AppearancePopover />

          {/* Streak Pill */}
          {currentStreak > 0 && (
            <div
              title={`${currentStreak} day streak`}
              className="hidden xl:inline-flex h-9 items-center gap-1.5 rounded-full border border-accent-amber/25 bg-accent-amber/10 px-3 font-geist text-xs font-bold text-accent-amber tnum"
            >
              <Flame size={13} className="fill-accent-amber/30" />
              <span>{currentStreak}D</span>
            </div>
          )}

          {/* Mastery Pill */}
          <div
            title={`${solvedCount} solved${total > 0 ? ` out of ${total}` : ''}`}
            className="hidden xl:inline-flex h-9 items-center gap-1.5 rounded-full border border-accent-green/25 bg-accent-green/10 px-3 font-geist text-xs font-bold text-foreground-muted tnum"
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
