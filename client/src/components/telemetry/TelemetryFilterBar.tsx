import React from 'react'
import { Filter, RotateCcw } from 'lucide-react'
import type { TelemetryFilterParams, TelemetryRangeFilter } from '@/hooks/useTelemetryDashboard'

interface TelemetryFilterBarProps {
  readonly filters: TelemetryFilterParams
  readonly availablePatterns: readonly string[]
  readonly availableProblemTypes: readonly string[]
  readonly onChange: (next: TelemetryFilterParams) => void
  readonly onReset: () => void
}

const RANGES: readonly { value: TelemetryRangeFilter; label: string }[] = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: 'all', label: 'All Time' },
]

const TYPE_LABELS: Record<string, string> = {
  coding: 'Coding',
  debug: 'Debug',
  mcq: 'MCQ',
  trick: 'Trick',
  ui: 'UI Sandbox',
  flash_drill: 'Flash Drill',
}

export const TelemetryFilterBar = ({
  filters,
  availablePatterns,
  availableProblemTypes,
  onChange,
  onReset,
}: TelemetryFilterBarProps): React.JSX.Element => {
  const activeRange = filters.range ?? 'all'
  const hasActiveFilters =
    activeRange !== 'all' ||
    (filters.difficulty && filters.difficulty !== 'all') ||
    (filters.pattern && filters.pattern !== 'all') ||
    (filters.mode && filters.mode !== 'all') ||
    (filters.problemType && filters.problemType !== 'all')

  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-tertiary font-geist mr-1">
        <Filter size={12} />
        <span>Scope</span>
      </div>

      {/* Date Range Pills */}
      <div className="inline-flex items-center rounded-xl border border-line bg-bg-primary/70 p-0.5">
        {RANGES.map((r) => {
          const isActive = activeRange === r.value
          return (
            <button
              key={r.value}
              type="button"
              onClick={() => onChange({ ...filters, range: r.value })}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider font-geist transition-colors cursor-pointer ${
                isActive
                  ? 'bg-accent-blue/20 text-accent-blue border border-accent-blue/35'
                  : 'text-text-tertiary hover:text-text-primary border border-transparent'
              }`}
            >
              {r.label}
            </button>
          )
        })}
      </div>

      {/* Difficulty */}
      <select
        aria-label="Filter by difficulty"
        value={filters.difficulty ?? 'all'}
        onChange={(e) => onChange({ ...filters, difficulty: e.target.value })}
        className="rounded-xl border border-line bg-bg-primary/80 px-2.5 py-1.5 text-[11px] font-geist text-text-secondary focus:outline-none focus:border-accent-blue/50"
      >
        <option value="all">All Difficulties</option>
        <option value="Easy">Easy</option>
        <option value="Medium">Medium</option>
        <option value="Hard">Hard</option>
      </select>

      {/* Pattern */}
      <select
        aria-label="Filter by pattern"
        value={filters.pattern ?? 'all'}
        onChange={(e) => onChange({ ...filters, pattern: e.target.value })}
        className="rounded-xl border border-line bg-bg-primary/80 px-2.5 py-1.5 text-[11px] font-geist text-text-secondary max-w-[180px] focus:outline-none focus:border-accent-blue/50"
      >
        <option value="all">All Patterns</option>
        {availablePatterns.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      {/* Mode */}
      <select
        aria-label="Filter by mode"
        value={filters.mode ?? 'all'}
        onChange={(e) => onChange({ ...filters, mode: e.target.value })}
        className="rounded-xl border border-line bg-bg-primary/80 px-2.5 py-1.5 text-[11px] font-geist text-text-secondary focus:outline-none focus:border-accent-blue/50"
      >
        <option value="all">All Modes</option>
        <option value="practice">Practice</option>
        <option value="recall">Recall</option>
        <option value="drill">Drill</option>
      </select>

      {/* Problem Type */}
      <select
        aria-label="Filter by problem type"
        value={filters.problemType ?? 'all'}
        onChange={(e) => onChange({ ...filters, problemType: e.target.value })}
        className="rounded-xl border border-line bg-bg-primary/80 px-2.5 py-1.5 text-[11px] font-geist text-text-secondary focus:outline-none focus:border-accent-blue/50"
      >
        <option value="all">All Types</option>
        {(availableProblemTypes.length > 0
          ? availableProblemTypes
          : ['coding', 'debug', 'mcq', 'trick', 'ui', 'flash_drill']
        ).map((t) => (
          <option key={t} value={t}>
            {TYPE_LABELS[t] ?? t}
          </option>
        ))}
      </select>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto inline-flex items-center gap-1 rounded-xl border border-line px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-text-tertiary hover:text-text-primary hover:bg-white/5 transition-colors cursor-pointer font-geist"
        >
          <RotateCcw size={11} />
          <span>Reset</span>
        </button>
      )}
    </div>
  )
}
