import { OverlayDialog } from '@/components/ui/OverlayDialog'
import React, { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Code2,
  BarChart2,
  Flame,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  Tag,
  CalendarDays,
  LineChart,
  BookOpen,
  ListChecks,
  Bookmark,
  Shield,
  X,
  Search,
  Activity,
  Timer,
  Building2,
  MessageSquareQuote,
  Layers,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { BUILD_TRACKS } from '@/utils/buildCatalog'
import { getMasteryRank, MASTERY_RANKS } from '@/utils/ranks'

interface MobileDrawerProps {
  readonly isOpen: boolean
  readonly onClose: () => void
}

interface NavItem {
  readonly to: string
  readonly label: string
  readonly description: string
  readonly icon: React.ReactNode
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Dashboard', description: 'Overview & collections', icon: <LayoutDashboard size={17} /> },
  { to: '/daily', label: 'Daily', description: 'Daily challenge', icon: <CalendarDays size={17} /> },
  { to: '/build', label: 'Build Hub', description: '8 multi-file runtime tracks', icon: <Layers size={17} /> },
  { to: '/problems', label: 'Problems', description: 'Browse coding exercises', icon: <Code2 size={17} /> },
  { to: '/companies', label: 'Companies', description: 'Company playbooks by frequency & recency', icon: <Building2 size={17} /> },
  { to: '/mock-interview', label: 'Mock / OA', description: 'Timed FAANG mock interview & OA', icon: <Timer size={17} /> },
  { to: '/behavioral', label: 'Behavioral Vault', description: 'STAR stories & 2-min spaced recall', icon: <MessageSquareQuote size={17} /> },
  { to: '/study-plans', label: 'Study Plans', description: 'Follow an ordered practice track', icon: <ListChecks size={17} /> },
  { to: '/lists', label: 'Study Lists', description: 'Bookmarks & custom playlists', icon: <Bookmark size={17} /> },
  { to: '/quiz', label: 'Quiz', description: 'MCQs & JavaScript trivia', icon: <HelpCircle size={17} /> },
  { to: '/review/due-today', label: 'Due Today', description: 'Spaced repetition review queue', icon: <RefreshCw size={17} /> },
  { to: '/review/mistakes', label: 'My Mistakes', description: 'Failed & assisted retries', icon: <AlertCircle size={17} /> },
  { to: '/review/assessments', label: 'Independent Assessments', description: 'Reassessment checks', icon: <ShieldCheck size={17} /> },
  { to: '/patterns', label: 'Patterns', description: 'Common coding patterns', icon: <Tag size={17} /> },
  { to: '/insights', label: 'Insights', description: 'Engineering articles & guides', icon: <BookOpen size={17} /> },
  { to: '/progress', label: 'Progress', description: 'Activity heatmap & history', icon: <BarChart2 size={17} /> },
  { to: '/stats', label: 'Stats', description: 'Performance charts', icon: <LineChart size={17} /> },
  { to: '/telemetry', label: 'Coding Stats', description: 'Session times & weak patterns', icon: <Activity size={17} /> },
]

export const MobileDrawer = ({ isOpen, onClose }: MobileDrawerProps): React.JSX.Element | null => {
  const { solvedCount, currentStreak } = useProgress()
  const { total } = useProblemCounts()
  const rank = getMasteryRank(solvedCount)

  const currentRankIndex = MASTERY_RANKS.findIndex((r) => r.level === rank.level)
  const nextRank = currentRankIndex > 0 ? MASTERY_RANKS[currentRankIndex - 1] : null
  const prevThreshold = rank.minSolved
  const nextThreshold = nextRank ? nextRank.minSolved : rank.minSolved || 1
  const rankProgress = nextRank
    ? Math.min(100, Math.max(0, Math.round(((solvedCount - prevThreshold) / (nextThreshold - prevThreshold)) * 100)))
    : 100

  useEffect(() => {
    if (!isOpen) return
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = (): void => {
      if (desktop.matches) onClose()
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [isOpen, onClose])

  const openSearch = (): void => {
    onClose()
    window.dispatchEvent(new CustomEvent('open-command-palette'))
  }

  if (!isOpen) return null

  return (
    <OverlayDialog
      label="Navigation menu"
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex lg:hidden pl-[env(safe-area-inset-left)] bg-black/70"
    >
      <div className="relative w-[85%] max-w-sm h-full border-r border-line bg-surface-muted flex flex-col z-10 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] border-b border-line bg-surface-muted">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span className="font-geist text-xs font-semibold uppercase tracking-wider text-foreground">
              Navigation
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 no-scrollbar">
          {/* Level Card */}
          <div className="rounded-lg border border-line bg-surface p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Shield size={13} style={{ color: rank.color }} />
                <span className="font-geist text-[9px] font-semibold uppercase tracking-[0.18em] text-foreground-muted">
                  Level
                </span>
              </div>
              <span
                className="rounded border bg-surface-elevated px-1.5 py-0.5 font-geist text-[10px] font-semibold"
                style={{ color: rank.color, borderColor: `${rank.color}40` }}
              >
                {rank.level}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="truncate font-geist text-xs font-semibold tracking-tight text-foreground uppercase">
                {rank.label}
              </span>
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-[width] duration-300 ease-out"
                    style={{ width: `${rankProgress}%`, backgroundColor: rank.color }}
                  />
                </div>
                <span className="shrink-0 font-geist text-[9px] font-semibold text-foreground-muted tnum">
                  {nextRank ? `${solvedCount}/${nextRank.minSolved}` : 'MAX'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openSearch}
            className="w-full flex items-center text-left px-3 py-2.5 rounded-lg border border-line bg-surface hover:border-line-strong text-foreground-muted hover:text-foreground transition-colors cursor-pointer font-geist text-xs"
          >
            <div className="flex items-center gap-2.5">
              <Search size={14} className="text-accent" />
              <span>Search commands & problems</span>
            </div>
            <kbd className="hidden sm:block ml-auto rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[9px] text-foreground-muted uppercase font-semibold">
              ⌘K
            </kbd>
          </button>

          <nav className="flex flex-col gap-1 pt-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors group select-none ${
                    isActive
                      ? 'border border-line-strong bg-surface-elevated text-foreground'
                      : 'text-foreground-muted hover:text-foreground hover:bg-surface border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`shrink-0 transition-colors ${
                        isActive ? 'text-accent' : 'text-foreground-muted group-hover:text-foreground'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-xs font-semibold tracking-tight">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-foreground-muted/80 truncate">
                        {item.description}
                      </span>
                    </div>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="space-y-2 border-t border-line pt-3">
            <p className="px-1 font-geist text-[10px] font-semibold uppercase tracking-wider text-text-tertiary">
              Build Tracks
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {BUILD_TRACKS.map((track) => (
                <NavLink
                  key={track.runtime}
                  to={`/build/${track.runtime}`}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'border-line-strong bg-surface-elevated text-foreground'
                        : 'border-line bg-surface text-foreground-muted hover:text-foreground'
                    }`
                  }
                >
                  <span className="truncate">{track.label}</span>
                  {!track.defaultAvailable && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-amber shrink-0" title="Unavailable" />
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-line bg-surface-muted flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface border border-line flex-1">
            <Flame size={14} className="text-accent-amber" />
            <div className="flex flex-col">
              <span className="text-[8px] font-semibold tracking-wider text-foreground-muted uppercase font-geist">Streak</span>
              <span className="text-accent-amber text-xs font-semibold font-geist tnum">{currentStreak}D</span>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface border border-line flex-1">
            <CheckCircle2 size={14} className="text-accent-green" />
            <div className="flex flex-col">
              <span className="text-[8px] font-semibold tracking-wider text-foreground-muted uppercase font-geist">Solved</span>
              <span className="text-accent-green text-xs font-semibold font-geist tnum">
                {solvedCount}{total > 0 && <span className="text-text-tertiary">/{total}</span>}
              </span>
            </div>
          </div>
        </div>
      </div>
    </OverlayDialog>
  )
}
