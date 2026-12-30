import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Code2,
  BarChart2,
  HelpCircle,
  RefreshCw,
  Tag,
  CalendarDays,
  LineChart,
  BookOpen,
  Shield,
  Bookmark,
  ListChecks,
  Activity,
  Timer,
  Repeat2,
  PanelLeftClose,
  Search,
  Flame,
  CheckCircle2,
} from 'lucide-react'
import { LineSidebar, type LineSidebarGroup } from '@/components/bits'
import { AppearancePopover } from '@/components/ui/AppearancePopover'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { getMasteryRank, MASTERY_RANKS } from '@/utils/ranks'

interface SidebarProps {
  readonly hasTopBar?: boolean
  readonly onCollapse: () => void
}
const SIDEBAR_GROUPS: readonly LineSidebarGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    accent: '#4f8dff',
    items: [
      { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={15} /> },
      { to: '/daily', label: 'Daily', icon: <CalendarDays size={15} /> },
    ],
  },
  {
    id: 'practice',
    label: 'Practice',
    accent: '#2dd4a0',
    items: [
      { to: '/problems', label: 'Problems', icon: <Code2 size={15} /> },
      { to: '/mock-interview', label: 'Mock / OA', icon: <Timer size={15} /> },
      { to: '/study-plans', label: 'Study Plans', icon: <ListChecks size={15} /> },
      { to: '/lists', label: 'Lists', icon: <Bookmark size={15} /> },
      { to: '/quiz', label: 'Quiz', icon: <HelpCircle size={15} /> },
      { to: '/review', label: 'Review', icon: <RefreshCw size={15} /> },
    ],
  },
  {
    id: 'knowledge',
    label: 'Knowledge',
    accent: '#9b7bff',
    items: [
      { to: '/patterns', label: 'Patterns', icon: <Tag size={15} /> },
      { to: '/insights', label: 'Insights', icon: <BookOpen size={15} /> },
    ],
  },
  {
    id: 'telemetry',
    label: 'Telemetry',
    accent: '#ffb347',
    items: [
      { to: '/progress', label: 'Progress', icon: <BarChart2 size={15} /> },
      { to: '/stats', label: 'Stats', icon: <LineChart size={15} /> },
      { to: '/telemetry', label: 'Coding Lab', icon: <Activity size={15} /> },
    ],
  },
]

export const Sidebar = ({ hasTopBar = false, onCollapse }: SidebarProps): React.JSX.Element => {
  const location = useLocation()
  const navigate = useNavigate()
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

  const openSearch = (): void => {
    window.dispatchEvent(new CustomEvent('open-command-palette'))
  }

  return (
    <aside
      className={`glass-card hidden w-[244px] shrink-0 flex-col rounded-3xl p-3.5 shadow-2xl lg:sticky lg:my-3 lg:ml-3 lg:flex lg:self-start z-30 ${
        hasTopBar
          ? 'lg:top-[calc(var(--app-header-height)+0.75rem)] lg:h-[calc(100dvh-var(--app-header-height)-1.5rem)]'
          : 'lg:top-3 lg:h-[calc(100dvh-1.5rem)]'
      }`}
    >
      {/* Brand + Collapse Header (hidden when top bar already displays them on /problem/:id) */}
      {!hasTopBar && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="YeetCode home"
            className="flex items-center gap-2.5 min-w-0 rounded-full pr-1.5 cursor-pointer group"
          >
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-elevated text-accent shadow-sm group-hover:border-accent/50 group-hover:shadow-glow transition-all duration-300">
              <Repeat2 size={14} />
            </div>
            <span className="font-display text-[14px] font-bold tracking-[0.06em] text-foreground truncate">
              YeetCode
            </span>
          </button>

          <button
            type="button"
            onClick={onCollapse}
            title="Collapse sidebar (⌘B)"
            aria-label="Collapse sidebar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer active-press"
          >
            <PanelLeftClose size={14} />
          </button>
        </div>
      )}

      {/* Quick Search Trigger */}
      {!hasTopBar && (
        <button
          type="button"
          onClick={openSearch}
          className="mb-3 flex h-9 w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface-muted/55 px-3 text-xs font-geist text-foreground-muted transition-all duration-200 hover:border-line-strong hover:text-foreground cursor-pointer active-press"
          title="Search commands and problems"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search size={13} className="shrink-0 text-foreground-muted" />
            <span className="truncate">Search...</span>
          </span>
          <kbd className="shrink-0 rounded-full border border-line bg-surface-elevated/80 px-1.5 py-0.5 text-[10px] font-bold text-foreground-muted uppercase">
            ⌘K
          </kbd>
        </button>
      )}

      {/* Clearance Rank Card */}
      <div className="mb-3 rounded-2xl border border-line bg-surface-muted/50 px-3 py-2.5 flex flex-col gap-1.5 relative overflow-hidden group">
        <div
          className="pointer-events-none absolute top-0 right-0 -mr-10 -mt-10 h-20 w-20 rounded-full blur-2xl opacity-20 transition-opacity duration-500 group-hover:opacity-35"
          style={{ backgroundColor: rank.color }}
        />
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <Shield size={12} className="shrink-0" style={{ color: rank.color }} />
            <span className="truncate font-geist text-[10px] font-bold tracking-tight text-foreground uppercase">
              {rank.label.replace(/_/g, ' ')}
            </span>
          </div>
          <span
            className="shrink-0 rounded-md border bg-surface-elevated/80 px-1.5 py-0.5 font-geist text-[10px] font-bold"
            style={{ color: rank.color, borderColor: `${rank.color}40` }}
          >
            {rank.level}
          </span>
        </div>

        <div className="flex items-center gap-2 relative z-10">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-1000 ease-out"
              style={{
                width: `${rankProgress}%`,
                backgroundColor: rank.color,
                boxShadow: `0 0 8px ${rank.color}`,
              }}
            />
          </div>
          <span className="shrink-0 font-geist text-[9px] font-bold text-foreground-muted tnum">
            {nextRank ? `${solvedCount}/${nextRank.minSolved}` : 'MAX'}
          </span>
        </div>
      </div>

      {/* Scrollable Navigation Groups */}
      <div className="custom-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-0.5">
        <LineSidebar
          groups={SIDEBAR_GROUPS}
          activePath={location.pathname}
        />
      </div>
      {/* Compact Utility Footer (hidden when top bar already shows telemetry on /problem/:id) */}
      {!hasTopBar && (
        <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-line pt-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {currentStreak > 0 && (
              <div
                title={`${currentStreak} day streak`}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-accent-amber/25 bg-accent-amber/10 px-2.5 font-geist text-[11px] font-bold text-accent-amber tnum"
              >
                <Flame size={12} className="fill-accent-amber/30 shrink-0" />
                <span>{currentStreak}D</span>
              </div>
            )}
            <div
              title={`${solvedCount} solved${total > 0 ? ` out of ${total}` : ''}`}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-accent-green/25 bg-accent-green/10 px-2.5 font-geist text-[11px] font-bold text-foreground-muted tnum"
            >
              <CheckCircle2 size={12} className="text-accent-green shrink-0" />
              <span className="text-accent-green">{solvedCount}</span>
              {total > 0 && <span className="text-text-tertiary">/{total}</span>}
            </div>
          </div>

          <AppearancePopover placement="top-left" compact />
        </div>
      )}
    </aside>
  )
}
