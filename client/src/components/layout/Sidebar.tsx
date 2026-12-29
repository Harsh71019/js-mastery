import React from 'react'
import { useLocation } from 'react-router-dom'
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
} from 'lucide-react'
import { LineSidebar, type LineSidebarGroup } from '@/components/bits'
import { useProgress } from '@/hooks/useProgress'
import { getMasteryRank, MASTERY_RANKS } from '@/utils/ranks'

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

export const Sidebar = (): React.JSX.Element => {
  const location = useLocation()
  const { solvedCount } = useProgress()
  const rank = getMasteryRank(solvedCount)

  const currentRankIndex = MASTERY_RANKS.findIndex((r) => r.level === rank.level)
  const nextRank = currentRankIndex > 0 ? MASTERY_RANKS[currentRankIndex - 1] : null
  const prevThreshold = rank.minSolved
  const nextThreshold = nextRank ? nextRank.minSolved : rank.minSolved || 1
  const rankProgress = nextRank
    ? Math.min(100, Math.max(0, Math.round(((solvedCount - prevThreshold) / (nextThreshold - prevThreshold)) * 100)))
    : 100

  return (
    <aside
      className="glass-card hidden w-[240px] shrink-0 flex-col rounded-3xl p-3.5 shadow-2xl lg:sticky lg:top-[calc(var(--app-header-height)+0.75rem)] lg:my-3 lg:ml-3 lg:flex lg:h-[calc(100dvh-var(--app-header-height)-1.5rem)] lg:self-start z-30"
    >
      {/* Clearance Rank Header */}
      <div className="mb-3 rounded-2xl border border-line bg-surface-muted/50 p-3 flex flex-col gap-2 relative overflow-hidden group">
        <div
          className="pointer-events-none absolute top-0 right-0 -mr-10 -mt-10 h-20 w-20 rounded-full blur-2xl opacity-20 transition-opacity duration-500 group-hover:opacity-35"
          style={{ backgroundColor: rank.color }}
        />
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-1.5">
            <Shield size={12} style={{ color: rank.color }} />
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
      </div>

      {/* Scrollable React Bits Line Sidebar */}
      <div className="custom-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
        <LineSidebar
          groups={SIDEBAR_GROUPS}
          activePath={location.pathname}
        />
      </div>
    </aside>
  )
}
