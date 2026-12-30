import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  XCircle,
  Clock,
  Timer,
  HardDrive,
  Cpu,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Activity,
  Calendar,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Award,
} from 'lucide-react'
import {
  useSubmissions,
  type RetentionTimingStatus,
  type SolveRetentionSummary,
  type SubmissionSummary,
  type TimedSolvePoint,
} from '@/hooks/useSubmissions'
import { Button } from '@/components/ui/Button'
import { formatSolveDuration, formatDurationDelta } from '@/utils/formatDuration'
import { formatDistanceToNow } from 'date-fns'

interface SubmissionsPanelProps {
  readonly problemId: string
  readonly refreshKey?: number
  readonly onLoadCode?: (code: string) => void
}

const getVerdictConfig = (verdict: string) => {
  const normalized = verdict.toLowerCase()
  if (normalized === 'accepted') {
    return {
      label: 'Accepted',
      icon: <CheckCircle2 size={13} className="text-accent-green shrink-0" />,
      colorClass: 'text-accent-green bg-accent-green/10 border-accent-green/30',
      badgeClass: 'text-accent-green',
    }
  }
  if (normalized === 'wrong-answer' || normalized === 'wrong answer') {
    return {
      label: 'Wrong Answer',
      icon: <XCircle size={13} className="text-accent-amber shrink-0" />,
      colorClass: 'text-accent-amber bg-accent-amber/10 border-accent-amber/30',
      badgeClass: 'text-accent-amber',
    }
  }
  if (normalized === 'time-limit-exceeded' || normalized === 'time limit exceeded') {
    return {
      label: 'Time Limit Exceeded',
      icon: <Clock size={13} className="text-purple-400 shrink-0" />,
      colorClass: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
      badgeClass: 'text-purple-400',
    }
  }
  return {
    label: 'Runtime Error',
    icon: <AlertTriangle size={13} className="text-accent-red shrink-0" />,
    colorClass: 'text-accent-red bg-accent-red/10 border-accent-red/30',
    badgeClass: 'text-accent-red',
  }
}

const RETENTION_STATUS_STYLE: Record<
  RetentionTimingStatus,
  { readonly label: string; readonly pillClass: string }
> = {
  'no-data': {
    label: 'No Timing Data',
    pillClass: 'text-text-tertiary bg-white/5 border-white/10',
  },
  baseline: {
    label: 'Baseline Recorded',
    pillClass: 'text-accent-blue bg-accent-blue/10 border-accent-blue/30',
  },
  strong: {
    label: 'Strong Retention',
    pillClass: 'text-accent-green bg-accent-green/10 border-accent-green/35',
  },
  steady: {
    label: 'Steady Retention',
    pillClass: 'text-accent-amber bg-accent-amber/10 border-accent-amber/35',
  },
  fading: {
    label: 'Needs Review',
    pillClass: 'text-accent-red bg-accent-red/10 border-accent-red/35',
  },
}

const SolveRetentionCard: React.FC<{ readonly summary: SolveRetentionSummary }> = ({ summary }) => {
  if (summary.timedAcceptedCount === 0) return null

  const statusMeta = RETENTION_STATUS_STYLE[summary.status]
  const maxDuration = Math.max(...summary.history.map((h) => h.solveDurationMs), 1)
  const visibleHistory = summary.history.slice(-12)

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer size={14} className="text-accent-blue shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-text-primary font-geist">
            Solve Time &amp; Retention
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider font-geist ${statusMeta.pillClass}`}
        >
          {summary.status === 'strong' && <TrendingDown size={11} />}
          {(summary.status === 'steady' || summary.status === 'fading') && <TrendingUp size={11} />}
          <span>{statusMeta.label}</span>
        </span>
      </div>

      <p className="text-xs text-text-secondary font-geist leading-relaxed">
        {summary.summaryLabel}
        {summary.timedAcceptedCount === 1
          ? ' — come back to this problem later and submit again to measure retention.'
          : summary.deltaFromFirstMs !== null && summary.deltaFromFirstPct !== null
            ? ` (${formatDurationDelta(summary.deltaFromFirstMs)} / ${summary.deltaFromFirstPct > 0 ? '+' : ''}${summary.deltaFromFirstPct}% vs your 1st solve).`
            : '.'}
      </p>

      {/* Solve-time KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">
            1st Solve
          </span>
          <span className="text-sm font-bold text-text-primary font-mono">
            {summary.firstSolveMs !== null ? formatSolveDuration(summary.firstSolveMs) : '—'}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">
            Latest
          </span>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-sm font-bold text-accent-blue font-mono">
              {summary.latestSolveMs !== null ? formatSolveDuration(summary.latestSolveMs) : '—'}
            </span>
            {summary.deltaFromPreviousMs !== null && (
              <span
                className={`text-[10px] font-mono font-bold ${
                  summary.deltaFromPreviousMs <= 0 ? 'text-accent-green' : 'text-accent-amber'
                }`}
              >
                {formatDurationDelta(summary.deltaFromPreviousMs)}
              </span>
            )}
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">
            Fastest
          </span>
          <span className="text-sm font-bold text-accent-green font-mono flex items-center gap-1">
            {summary.bestSolveMs !== null ? formatSolveDuration(summary.bestSolveMs) : '—'}
            {summary.isLatestPersonalBest && summary.timedAcceptedCount > 1 && (
              <Award size={12} className="text-accent-green shrink-0" />
            )}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 flex flex-col gap-0.5">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">
            Average ({summary.timedAcceptedCount})
          </span>
          <span className="text-sm font-bold text-text-secondary font-mono">
            {summary.averageSolveMs !== null ? formatSolveDuration(summary.averageSolveMs) : '—'}
          </span>
        </div>
      </div>

      {/* Chronological Solve-Time Progression Bars */}
      {visibleHistory.length >= 2 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-[10px] text-text-tertiary font-geist">
            <span className="uppercase tracking-wider font-bold">Accepted Solve Trend (Oldest → Latest)</span>
            <span className="font-mono">Lower bar = faster recall</span>
          </div>
          <div className="flex items-end gap-2 h-16 px-2 pt-2 pb-1 rounded-lg bg-black/35 border border-white/5 overflow-x-auto">
            {visibleHistory.map((point, idx) => {
              const heightPct = Math.max(18, Math.round((point.solveDurationMs / maxDuration) * 100))
              const isLatest = idx === visibleHistory.length - 1
              const barColor =
                isLatest && summary.status === 'fading'
                  ? 'bg-accent-red'
                  : isLatest && summary.status === 'steady'
                    ? 'bg-accent-amber'
                    : point.isPersonalBest
                      ? 'bg-accent-green'
                      : isLatest
                        ? 'bg-accent-blue'
                        : 'bg-white/25'

              const formattedDate = (() => {
                try {
                  return formatDistanceToNow(new Date(point.submittedAt), { addSuffix: true })
                } catch {
                  return point.submittedAt
                }
              })()

              return (
                <div
                  key={point.submissionId}
                  className="flex-1 min-w-[36px] flex flex-col items-center justify-end gap-1 h-full"
                  title={`Solve #${point.attemptNumber}: ${formatSolveDuration(point.solveDurationMs)}${point.deltaFromPreviousMs !== null ? ` (${formatDurationDelta(point.deltaFromPreviousMs)} vs prev)` : ''} · ${formattedDate}${point.isRecall ? ' · Recall' : ''}`}
                >
                  <span className="text-[9px] font-mono text-text-tertiary leading-none">
                    {formatSolveDuration(point.solveDurationMs)}
                  </span>
                  <div
                    className={`w-full max-w-[28px] rounded-t-sm transition-all duration-300 ${barColor}`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[9px] font-mono text-text-tertiary leading-none">
                    #{point.attemptNumber}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export const SubmissionsPanel: React.FC<SubmissionsPanelProps> = ({ problemId, refreshKey = 0, onLoadCode }) => {
  const { submissions, retentionComparison, isLoading, error, refetch } = useSubmissions(problemId)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [submissionCodeMap, setSubmissionCodeMap] = useState<Record<string, string>>({})
  const [loadingCodeId, setLoadingCodeId] = useState<string | null>(null)

  React.useEffect(() => {
    if (refreshKey > 0) refetch()
  }, [refreshKey, refetch])

  const timedPointById = useMemo(() => {
    const map = new Map<string, TimedSolvePoint>()
    for (const point of retentionComparison?.history ?? []) {
      map.set(point.submissionId, point)
    }
    return map
  }, [retentionComparison])

  const handleToggleExpand = async (item: SubmissionSummary) => {
    if (expandedId === item.submissionId) {
      setExpandedId(null)
      return
    }

    setExpandedId(item.submissionId)

    if (!submissionCodeMap[item.submissionId]) {
      setLoadingCodeId(item.submissionId)
      try {
        const res = await fetch(`/api/submissions/${encodeURIComponent(problemId)}/${encodeURIComponent(item.submissionId)}`)
        if (res.ok) {
          const json = (await res.json()) as { success: boolean; data: { code: string } }
          if (json.data?.code) {
            setSubmissionCodeMap((prev) => ({
              ...prev,
              [item.submissionId]: json.data.code,
            }))
          }
        }
      } catch {
        // Ignore fetch errors
      } finally {
        setLoadingCodeId(null)
      }
    }
  }

  if (isLoading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 text-text-tertiary">
        <div className="w-6 h-6 border-2 border-white/10 border-t-accent-blue rounded-full animate-spin" />
        <span className="text-xs font-geist uppercase tracking-wider">Loading Submissions…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl border border-accent-red/20 bg-accent-red/5 text-xs text-text-secondary flex flex-col gap-2">
        <p className="text-accent-red font-bold font-geist">Failed to load submissions</p>
        <p className="text-text-tertiary">{error}</p>
        <Button variant="secondary" size="sm" onClick={refetch} className="w-fit text-xs mt-2">
          Retry
        </Button>
      </div>
    )
  }

  if (submissions.length === 0) {
    return (
      <div className="py-12 px-4 rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center text-center gap-3 text-text-tertiary bg-white/[0.01]">
        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-text-tertiary">
          <Activity size={18} />
        </div>
        <div>
          <p className="text-text-primary text-sm font-bold font-geist mb-1">No Submissions Recorded</p>
          <p className="text-xs text-text-tertiary max-w-sm font-geist">
            Submit your solution to record solve time, benchmark runtime speed, and compare retention across revisits.
          </p>
        </div>
      </div>
    )
  }

  const acceptedList = submissions.filter((s) => s.verdict.toString().toLowerCase() === 'accepted')
  const fastest = acceptedList.reduce<number | null>((min, s) => {
    if (typeof s.executionTimeMs === 'number') {
      return min === null ? s.executionTimeMs : Math.min(min, s.executionTimeMs)
    }
    return min
  }, null)

  const leastMemory = acceptedList.reduce<number | null>((min, s) => {
    if (typeof s.memoryUsageMb === 'number') {
      return min === null ? s.memoryUsageMb : Math.min(min, s.memoryUsageMb)
    }
    return min
  }, null)

  return (
    <div className="flex flex-col gap-5">
      {/* Solve Time & Retention Comparison */}
      {retentionComparison && retentionComparison.timedAcceptedCount > 0 && (
        <SolveRetentionCard summary={retentionComparison} />
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">Total</span>
          <span className="text-base font-bold text-text-primary font-mono">{submissions.length}</span>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">Accepted</span>
          <span className="text-base font-bold text-accent-green font-mono">{acceptedList.length}</span>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">Best Speed</span>
          <span className="text-base font-bold text-accent-blue font-mono">
            {fastest !== null ? `${fastest.toFixed(1)} ms` : '—'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider font-geist">Best Memory</span>
          <span className="text-base font-bold text-purple-400 font-mono">
            {leastMemory !== null ? `${leastMemory.toFixed(1)} MB` : '—'}
          </span>
        </div>
      </div>

      {/* Submissions List */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs text-text-tertiary font-geist uppercase tracking-wider font-bold px-1">
          <span>Submission History</span>
          <span>{submissions.length} Attempts</span>
        </div>

        {submissions.map((item, idx) => {
          const config = getVerdictConfig(item.verdict.toString())
          const isExpanded = expandedId === item.submissionId
          const code = submissionCodeMap[item.submissionId]
          const isLoadingCode = loadingCodeId === item.submissionId
          const timedPoint = timedPointById.get(item.submissionId)

          const timeAgo = (() => {
            try {
              return formatDistanceToNow(new Date(item.submittedAt), { addSuffix: true })
            } catch {
              return item.submittedAt
            }
          })()

          return (
            <div
              key={item.submissionId || idx}
              className={`rounded-xl border transition-all duration-200 overflow-hidden ${
                isExpanded ? 'border-white/20 bg-[#0d0d0d]' : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15'
              }`}
            >
              <div
                onClick={() => handleToggleExpand(item)}
                className="p-3.5 flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">{config.icon}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-bold font-geist ${config.badgeClass}`}>{config.label}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/5 border border-white/10 text-text-tertiary font-mono">
                        JS
                      </span>
                      {item.isRecall && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-accent-amber/10 border border-accent-amber/30 text-accent-amber font-geist font-semibold">
                          Recall
                        </span>
                      )}
                      {timedPoint?.isPersonalBest && (retentionComparison?.timedAcceptedCount ?? 0) > 1 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-accent-green/10 border border-accent-green/30 text-accent-green font-mono font-bold">
                          PB
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-text-tertiary font-geist mt-0.5 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={10} />
                        <span>{timeAgo}</span>
                      </span>
                      {typeof item.solveDurationMs === 'number' && item.solveDurationMs > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-text-secondary font-mono"
                          title="Active time taken to solve until Submit"
                        >
                          <Timer size={10} className="text-accent-blue" />
                          <span>{formatSolveDuration(item.solveDurationMs)}</span>
                          {timedPoint?.deltaFromPreviousMs !== null && timedPoint?.deltaFromPreviousMs !== undefined && (
                            <span
                              className={
                                timedPoint.deltaFromPreviousMs <= 0 ? 'text-accent-green' : 'text-accent-amber'
                              }
                            >
                              ({formatDurationDelta(timedPoint.deltaFromPreviousMs)})
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:flex items-center gap-3 text-xs font-mono">
                    {typeof item.executionTimeMs === 'number' && (
                      <div className="flex items-center gap-1 text-accent-blue" title="Code execution runtime">
                        <Cpu size={12} />
                        <span>{item.executionTimeMs.toFixed(1)} ms</span>
                      </div>
                    )}
                    {typeof item.memoryUsageMb === 'number' && (
                      <div className="flex items-center gap-1 text-purple-400" title="Memory">
                        <HardDrive size={12} />
                        <span>{item.memoryUsageMb.toFixed(1)} MB</span>
                      </div>
                    )}
                  </div>

                  <div className="text-text-tertiary hover:text-white transition-colors">
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </div>
                </div>
              </div>

              {/* Expanded Details and Code View */}
              {isExpanded && (
                <div className="border-t border-white/[0.08] p-3.5 sm:p-4 bg-black/40 flex flex-col gap-3.5">
                  {/* Mobile Runtime & Memory Row */}
                  {(typeof item.executionTimeMs === 'number' || typeof item.memoryUsageMb === 'number') && (
                    <div className="flex sm:hidden flex-wrap items-center gap-3 text-xs font-mono">
                      {typeof item.executionTimeMs === 'number' && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-blue/10 border border-accent-blue/20 text-accent-blue">
                          <Cpu size={12} />
                          <span>{item.executionTimeMs.toFixed(1)} ms</span>
                        </div>
                      )}
                      {typeof item.memoryUsageMb === 'number' && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400">
                          <HardDrive size={12} />
                          <span>{item.memoryUsageMb.toFixed(1)} MB</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Telemetry row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-geist">
                    <div className="flex flex-wrap items-center gap-4">
                      {typeof item.solveDurationMs === 'number' && item.solveDurationMs > 0 && (
                        <div className="flex items-center gap-1.5 text-text-primary">
                          <Timer size={12} className="text-accent-blue" />
                          <span>
                            Solve time: <strong className="font-mono">{formatSolveDuration(item.solveDurationMs)}</strong>
                            {timedPoint?.deltaFromFirstMs !== null && timedPoint?.deltaFromFirstMs !== undefined && (
                              <span className="text-text-tertiary ml-1.5">
                                ({formatDurationDelta(timedPoint.deltaFromFirstMs)} vs 1st)
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                      {typeof item.beatsRuntime === 'number' && (
                        <div className="flex items-center gap-1.5 text-accent-green">
                          <Activity size={12} />
                          <span>
                            Beats <strong className="font-bold">{item.beatsRuntime.toFixed(1)}%</strong> runtime
                          </span>
                        </div>
                      )}
                      {typeof item.beatsMemory === 'number' && (
                        <div className="flex items-center gap-1.5 text-purple-400">
                          <Activity size={12} />
                          <span>
                            Beats <strong className="font-bold">{item.beatsMemory.toFixed(1)}%</strong> memory
                          </span>
                        </div>
                      )}
                    </div>

                    {code && onLoadCode && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onLoadCode(code)}
                        className="w-full sm:w-auto min-h-11 sm:min-h-0 text-xs font-geist font-bold flex items-center justify-center gap-1.5 py-2 sm:py-1 px-4 sm:px-3"
                      >
                        <RotateCcw size={12} className="text-accent-blue" />
                        <span>Restore into Editor</span>
                      </Button>
                    )}
                  </div>

                  {/* Code snippet */}
                  <div className="relative rounded-lg bg-[#050505] border border-white/10 p-3 overflow-x-auto">
                    {isLoadingCode ? (
                      <div className="py-6 flex items-center justify-center text-xs text-text-tertiary font-geist">
                        Fetching submission code…
                      </div>
                    ) : code ? (
                      <pre className="text-xs font-mono text-text-secondary leading-relaxed whitespace-pre font-geist">
                        <code>{code}</code>
                      </pre>
                    ) : (
                      <div className="py-4 text-xs text-text-tertiary font-geist text-center">
                        Code for this submission is not stored.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
