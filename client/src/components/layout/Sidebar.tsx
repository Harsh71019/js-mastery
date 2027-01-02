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
  Building2,
  MessageSquareQuote,
  Repeat2,
  PanelLeftClose,
  Search,
  Flame,
  CheckCircle2,
  Layers,
  AlertCircle,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { LineSidebar, type LineSidebarGroup } from '@/components/bits'
import { AppearancePopover } from '@/components/ui/AppearancePopover'
import { useProgress } from '@/hooks/useProgress'
import { useProblemCounts } from '@/hooks/useProblemCounts'
import { BUILD_TRACKS } from '@/utils/buildCatalog'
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
    id: 'build',
    label: 'Build Tracks',
    accent: '#38bdf8',
    items: [
      { to: '/build', label: 'Build Hub', icon: <Layers size={15} />, exact: true },
      ...BUILD_TRACKS.map((track) => ({
        to: `/build/${track.runtime}`,
        label: track.label,
        icon: <Terminal size={14} />,
      })),
    ],
  },
  {
    id: 'practice',
    label: 'Practice',
    accent: '#2dd4a0',
    items: [
      { to: '/problems', label: 'Problems', icon: <Code2 size={15} /> },
      { to: '/companies', label: 'Companies', icon: <Building2 size={15} /> },
      { to: '/mock-interview', label: 'Mock / OA', icon: <Timer size={15} /> },
      { to: '/behavioral', label: 'Behavioral', icon: <MessageSquareQuote size={15} /> },
      { to: '/study-plans', label: 'Study Plans', icon: <ListChecks size={15} /> },
      { to: '/lists', label: 'Lists', icon: <Bookmark size={15} /> },
      { to: '/quiz', label: 'Quiz', icon: <HelpCircle size={15} /> },
      { to: '/review', label: 'Due Today', icon: <RefreshCw size={15} />, exact: true },
      { to: '/review/mistakes', label: 'My Mistakes', icon: <AlertCircle size={15} /> },
      { to: '/review/assessments', label: 'Independent', icon: <ShieldCheck size={15} /> },
    ],
  },
  {
    id: 'knowledge',
    label: 'Learn',
    accent: '#9b7bff',
    items: [
      { to: '/patterns', label: 'Patterns', icon: <Tag size={15} /> },
      { to: '/insights', label: 'Insights', icon: <BookOpen size={15} /> },
    ],
  },
  {
    id: 'telemetry',
    label: 'Analytics',
    accent: '#ffb347',
    items: [
      { to: '/progress', label: 'Progress', icon: <BarChart2 size={15} /> },
      { to: '/stats', label: 'Stats', icon: <LineChart size={15} /> },
      { to: '/telemetry', label: 'Coding Stats', icon: <Activity size={15} /> },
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
      className={`hidden w-[240px] shrink-0 flex-col border-r border-line bg-surface-muted px-3 py-3 lg:sticky lg:flex lg:self-start z-30 ${
        hasTopBar
          ? 'lg:top-(--app-header-height) lg:h-[calc(100dvh-var(--app-header-height))]'
          : 'lg:top-0 lg:h-dvh'
      }`}
    >
      {/* Brand + Collapse Header (hidden when top bar already displays them on /problem/:id) */}
      {!hasTopBar && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="YeetCode home"
            className="flex items-center gap-2 min-w-0 rounded-lg pr-1.5 cursor-pointer group"
          >
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-surface-elevated text-accent transition-colors group-hover:border-accent/50">
              <Repeat2 size={14} />
            </div>
            <span className="font-display text-[14px] font-bold tracking-[0.04em] text-foreground truncate">
              YeetCode
            </span>
          </button>

          <button
            type="button"
            onClick={onCollapse}
            title="Collapse sidebar (⌘B)"
            aria-label="Collapse sidebar"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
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
          className="mb-3 flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-geist text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground cursor-pointer"
          title="Search commands and problems"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search size={13} className="shrink-0 text-foreground-muted" />
            <span className="truncate">Search...</span>
          </span>
          <kbd className="shrink-0 rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-foreground-muted uppercase">
            ⌘K
          </kbd>
        </button>
      )}

      {/* Level Card */}
      <div className="mb-3 rounded-lg border border-line bg-surface px-3 py-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Shield size={12} className="shrink-0" style={{ color: rank.color }} />
            <span className="truncate font-geist text-[10px] font-semibold tracking-tight text-foreground uppercase">
              {rank.label}
            </span>
          </div>
          <span
            className="shrink-0 rounded border bg-surface-elevated px-1.5 py-0.5 font-geist text-[10px] font-semibold"
            style={{ color: rank.color, borderColor: `${rank.color}40` }}
          >
            {rank.level}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${rankProgress}%`,
                backgroundColor: rank.color,
              }}
            />
          </div>
          <span className="shrink-0 font-geist text-[9px] font-semibold text-foreground-muted tnum">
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
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 font-geist text-[11px] font-semibold text-accent-amber tnum"
              >
                <Flame size={12} className="shrink-0" />
                <span>{currentStreak}D</span>
              </div>
            )}
            <div
              title={`${solvedCount} solved${total > 0 ? ` out of ${total}` : ''}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 font-geist text-[11px] font-semibold text-foreground-muted tnum"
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
