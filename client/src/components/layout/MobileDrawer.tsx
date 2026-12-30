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
} from 'lucide-react'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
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
  { to: '/', label: 'Dashboard', description: 'Overview & system clusters', icon: <LayoutDashboard size={17} /> },
  { to: '/daily', label: 'Daily', description: 'Daily challenge objective', icon: <CalendarDays size={17} /> },
  { to: '/problems', label: 'Problems', description: 'Browse coding exercises', icon: <Code2 size={17} /> },
  { to: '/mock-interview', label: 'Mock / OA', description: 'Timed FAANG mock interview & OA', icon: <Timer size={17} /> },
  { to: '/study-plans', label: 'Study Plans', description: 'Follow an ordered practice track', icon: <ListChecks size={17} /> },
  { to: '/lists', label: 'Study Lists', description: 'Bookmarks & custom playlists', icon: <Bookmark size={17} /> },
  { to: '/quiz', label: 'Quiz Hub', description: 'MCQs & JavaScript trivia', icon: <HelpCircle size={17} /> },
  { to: '/review', label: 'Review Queue', description: 'Active recall spaced repetition', icon: <RefreshCw size={17} /> },
  { to: '/patterns', label: 'Patterns', description: 'Algorithmic loop patterns', icon: <Tag size={17} /> },
  { to: '/insights', label: 'Insights', description: 'Real-world tech postmortems', icon: <BookOpen size={17} /> },
  { to: '/progress', label: 'Progress', description: 'Heatmaps & solve logs', icon: <BarChart2 size={17} /> },
  { to: '/stats', label: 'Analytics', description: 'Performance telemetry', icon: <LineChart size={17} /> },
  { to: '/telemetry', label: 'Coding Lab', description: 'Deep session & weakness telemetry', icon: <Activity size={17} /> },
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
      className="flex lg:hidden pl-[env(safe-area-inset-left)] bg-black/65 backdrop-blur-md"
    >
      <div className="glass-card relative my-2 ml-2 w-[85%] max-w-sm h-[calc(100%-1rem)] rounded-3xl shadow-2xl flex flex-col z-10 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 pt-[max(1rem,env(safe-area-inset-top))] border-b border-line bg-surface-muted/40">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent shadow-glow-sm" />
            <span className="font-geist text-xs font-bold uppercase tracking-wider text-foreground">
              Navigation
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 no-scrollbar">
          {/* Clearance Rank Card */}
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-3.5 flex flex-col gap-2.5 relative overflow-hidden">
            <div
              className="pointer-events-none absolute top-0 right-0 -mr-12 -mt-12 h-24 w-24 rounded-full blur-2xl opacity-20"
              style={{ backgroundColor: rank.color }}
            />
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center gap-1.5">
                <Shield size={13} style={{ color: rank.color }} />
                <span className="font-geist text-[9px] font-bold uppercase tracking-[0.2em] text-foreground-muted">
                  Clearance
                </span>
              </div>
              <span
                className="rounded-md border bg-surface-elevated/80 px-1.5 py-0.5 font-geist text-[10px] font-bold"
                style={{ color: rank.color, borderColor: `${rank.color}40` }}
              >
                {rank.level}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 relative z-10">
              <span className="truncate font-geist text-xs font-bold tracking-tight text-foreground uppercase">
                {rank.label.replace(/_/g, ' ')}
              </span>
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${rankProgress}%`, backgroundColor: rank.color, boxShadow: `0 0 8px ${rank.color}` }}
                  />
                </div>
                <span className="shrink-0 font-geist text-[9px] font-bold text-foreground-muted tnum">
                  {nextRank ? `${solvedCount}/${nextRank.minSolved}` : 'MAX'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openSearch}
            className="w-full flex items-center text-left px-3.5 py-2.5 rounded-2xl border border-line bg-surface-muted/50 hover:border-line-strong text-foreground-muted hover:text-foreground transition-all cursor-pointer font-geist text-xs"
          >
            <div className="flex items-center gap-2.5">
              <Search size={14} className="text-accent" />
              <span>Search commands & problems</span>
            </div>
            <kbd className="hidden sm:block ml-auto rounded-full border border-line bg-surface-elevated/80 px-1.5 py-0.5 text-[9px] text-foreground-muted uppercase font-bold">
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
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all group select-none ${
                    isActive
                      ? 'border border-line-strong bg-surface-elevated/90 text-foreground shadow-glow-sm'
                      : 'text-foreground-muted hover:text-foreground hover:bg-surface-muted/50 border border-transparent'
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
                      <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-glow-sm shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-line bg-surface-muted/30 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-accent-amber/10 border border-accent-amber/20 flex-1">
            <Flame size={14} className="text-accent-amber fill-accent-amber/25" />
            <div className="flex flex-col">
              <span className="text-[8px] font-bold tracking-wider text-foreground-muted uppercase font-geist">Streak</span>
              <span className="text-accent-amber text-xs font-bold font-geist tnum">{currentStreak}D</span>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-accent-green/10 border border-accent-green/20 flex-1">
            <CheckCircle2 size={14} className="text-accent-green" />
            <div className="flex flex-col">
              <span className="text-[8px] font-bold tracking-wider text-foreground-muted uppercase font-geist">Verified</span>
              <span className="text-accent-green text-xs font-bold font-geist tnum">
                {solvedCount}{total > 0 && <span className="text-text-tertiary">/{total}</span>}
              </span>
            </div>
          </div>
        </div>
      </div>
    </OverlayDialog>
  )
}
