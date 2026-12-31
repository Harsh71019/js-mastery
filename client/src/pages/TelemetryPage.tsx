import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Brain,
  Bug,
  Clock,
  Eye,
  Flame,
  Gauge,
  Keyboard,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useTelemetryDashboard, type TelemetryFilterParams } from '@/hooks/useTelemetryDashboard'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { StatCard } from '@/components/progress/StatCard'
import { TelemetryFilterBar } from '@/components/telemetry/TelemetryFilterBar'
import { NextFocusCoachCard } from '@/components/telemetry/NextFocusCoachCard'
import { TelemetryDiagnosticPanels } from '@/components/telemetry/TelemetryDiagnosticPanels'

const formatDuration = (ms: number | null | undefined): string => {
  if (typeof ms !== 'number' || ms <= 0) return '—'
  const totalSec = Math.round(ms / 1000)
  if (totalSec < 60) return `${totalSec}s`
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
  const hrs = Math.floor(mins / 60)
  const remMins = mins % 60
  return `${hrs}h ${remMins}m`
}

const formatTotalHours = (ms: number): string => {
  if (!ms || ms <= 0) return '0m'
  const totalMins = Math.round(ms / 60000)
  if (totalMins < 60) return `${totalMins}m`
  const hrs = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  return `${hrs}h ${mins}m`
}

const struggleColor = (score: number): string => {
  if (score >= 65) return 'text-accent-red bg-accent-red/10 border-accent-red/30'
  if (score >= 40) return 'text-accent-amber bg-accent-amber/10 border-accent-amber/30'
  return 'text-accent-green bg-accent-green/10 border-accent-green/30'
}

export const TelemetryPage = (): React.JSX.Element => {
  const navigate = useNavigate()
  const [filters, setFilters] = React.useState<TelemetryFilterParams>({
    range: 'all',
    difficulty: 'all',
    pattern: 'all',
    mode: 'all',
    problemType: 'all',
  })
  const { data, isLoading, error, refetch } = useTelemetryDashboard(filters)
  const [selectedDay, setSelectedDay] = React.useState<string | null>(null)
  const [selectedHour, setSelectedHour] = React.useState<number | null>(null)

  const resetFilters = React.useCallback(() => {
    setFilters({
      range: 'all',
      difficulty: 'all',
      pattern: 'all',
      mode: 'all',
      problemType: 'all',
    })
  }, [])

  if (isLoading) {
    return (
      <PageContainer className="flex flex-col gap-6 pb-24">
        <div className="h-64 flex flex-col items-center justify-center gap-4">
          <div className="w-8 h-8 border-2 border-dashed border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
          <span className="font-geist text-[10px] font-bold uppercase tracking-[0.22em] text-text-tertiary animate-pulse">
            Loading coding stats...
          </span>
        </div>
      </PageContainer>
    )
  }

  if (error || !data) {
    return (
      <PageContainer className="flex flex-col gap-6 pb-24">
        <Card className="p-8 flex flex-col items-center justify-center gap-4 text-center">
          <AlertTriangle size={28} className="text-accent-red" />
          <p className="text-sm text-text-primary font-semibold">Could not load coding stats</p>
          <p className="text-xs text-text-tertiary">{error ?? 'Unknown error'}</p>
          <Button variant="secondary" size="sm" onClick={refetch} className="flex items-center gap-1.5">
            <RefreshCw size={13} />
            <span>Retry</span>
          </Button>
        </Card>
      </PageContainer>
    )
  }

  const { overview, independence, errorDna, patternBreakdown, dailyTrend, hourlyPerformance, reflections, recentSessions, complexity, followUps } = data

  const totalInd = Math.max(1, independence.totalSolvedSessions)
  const soloPct = Math.round((independence.independent / totalInd) * 100)
  const hintPct = Math.round((independence.hintAssisted / totalInd) * 100)
  const peekPct = Math.round((independence.solutionPeeked / totalInd) * 100)

  const maxDailyMins = Math.max(1, ...dailyTrend.map((d) => d.activeMinutes))
  const maxErrorCount = Math.max(1, ...errorDna.map((e) => e.count))
  const maxHourActivity = Math.max(1, ...hourlyPerformance.map((h) => h.sessions + h.submissions))

  const peakHour = [...hourlyPerformance]
    .filter((h) => h.sessions > 0 || h.submissions > 0)
    .sort((a, b) => b.acceptanceRate - a.acceptanceRate || b.solved - a.solved)[0]

  return (
    <PageContainer className="flex flex-col gap-4 relative pb-10">
      {/* Compact Actions Bar */}
      <div className="flex items-center justify-end gap-2 relative z-10">
        <Button
          variant="secondary"
          size="sm"
          onClick={refetch}
          className="text-xs font-geist font-bold uppercase tracking-wider flex items-center gap-1.5"
        >
          <RefreshCw size={12} />
          <span>Refresh</span>
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate('/problems')}
          className="text-xs font-geist font-bold uppercase tracking-wider flex items-center gap-1.5"
        >
          <span>Practice Now</span>
          <ArrowUpRight size={13} />
        </Button>
      </div>

      {/* Scope & Dimension Filter Bar */}
      <div className="relative z-10">
        <TelemetryFilterBar
          filters={filters}
          availablePatterns={data.availableFilters?.patterns ?? []}
          availableProblemTypes={data.availableFilters?.problemTypes ?? []}
          onChange={setFilters}
          onReset={resetFilters}
        />
      </div>

      {/* Auto-generated Coaching Recommendations */}
      {data.nextFocusCoach && data.nextFocusCoach.length > 0 && (
        <NextFocusCoachCard recommendations={data.nextFocusCoach} />
      )}

      {/* Overview KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 relative z-10">
        <StatCard
          label="Active Coding"
          value={formatTotalHours(overview.totalActiveMs)}
          accentColor="#4f8dff"
        />
        <StatCard
          label="Solo Solve Rate"
          value={`${overview.independentSolveRate}%`}
          accentColor="#2dd4a0"
        />
        <StatCard
          label="Avg Solve Time"
          value={formatDuration(overview.avgSolveTimeMs)}
          accentColor="#9b7bff"
        />
        <StatCard
          label="Think → Code"
          value={formatDuration(overview.medianThinkTimeMs)}
          accentColor="#ffb347"
        />
        <StatCard
          label="1st-Try Pass"
          value={`${overview.firstTryRate}%`}
          accentColor="#22c55e"
        />
        <StatCard
          label="Focus Score"
          value={`${overview.focusScore}/100`}
          accentColor="#38bdf8"
        />
      </div>

      {/* Empty State Callout if no sessions yet */}
      {overview.totalSessions === 0 && (
        <Card className="p-6 border-accent-blue/20 bg-accent-blue/[0.03] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-accent-blue font-geist">
              No Sessions Yet
            </span>
            <p className="text-xs text-text-secondary max-w-2xl">
              Open any coding problem and start writing code — YeetCode tracks your coding time,
              time to first keystroke, keystrokes, hints, solution views, common errors, and confidence.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => navigate('/problems')}>
            Start a Session →
          </Button>
        </Card>
      )}

      {/* Top Balanced Two-Column Grid: Left (2/3) matches Right (1/3) height */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 relative z-10 items-start">
        {/* Left Column (2/3): Weakest Patterns, Common Errors, Editor Activity */}
        <div className="xl:col-span-2 flex flex-col gap-5">
          <section className="flex flex-col gap-2.5">
            <SectionHeader
              icon={<Target size={15} />}
              title="Weakest Patterns"
              accent="amber"
              meta="Sorted by difficulty"
            />
            <Card className="p-4 flex flex-col gap-3">
              {patternBreakdown.length === 0 ? (
                <div className="py-5 text-center text-xs text-foreground-muted">
                  Complete coding sessions to rank your weakest patterns automatically.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-line text-[10px] uppercase tracking-wider text-foreground-muted">
                        <th className="py-2 pr-3 font-medium">Pattern</th>
                        <th className="py-2 px-2 text-right font-medium">Sessions</th>
                        <th className="py-2 px-2 text-right font-medium">Solo %</th>
                        <th className="py-2 px-2 text-right font-medium">Peek %</th>
                        <th className="py-2 px-2 text-right font-medium">Avg Time</th>
                        <th className="py-2 px-2 text-right font-medium">Struggle</th>
                        <th className="py-2 pl-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {patternBreakdown.slice(0, 10).map((row) => (
                        <tr key={row.patternTag} className="hover:bg-surface-elevated transition-colors">
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-foreground">{row.patternTag}</div>
                            <div className="text-[10px] text-foreground-muted">
                              {row.uniqueProblems} problem{row.uniqueProblems === 1 ? '' : 's'}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-foreground-muted tnum">{row.sessions}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-accent-green tnum">{row.independentRate}%</td>
                          <td className="py-2.5 px-2 text-right font-mono text-accent-amber tnum">{row.solutionPeekRate}%</td>
                          <td className="py-2.5 px-2 text-right font-mono text-foreground-muted tnum">{formatDuration(row.avgActiveMs)}</td>
                          <td className="py-2.5 px-2 text-right">
                            <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold font-mono tnum ${struggleColor(row.struggleScore)}`}>
                              {row.struggleScore}
                            </span>
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/patterns/${encodeURIComponent(row.patternTag)}`)}
                              className="inline-flex items-center justify-center rounded-md border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/20 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Drill →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </section>

          <section className="flex flex-col gap-2.5">
            <SectionHeader
              icon={<Bug size={15} />}
              title="Common Errors"
              accent="purple"
              meta="Most frequent errors"
            />
            <Card className="p-4 flex flex-col gap-2.5">
              {errorDna.length === 0 ? (
                <div className="py-4 text-center text-xs text-foreground-muted">
                  No runtime or logic errors recorded yet.
                </div>
              ) : (
                errorDna.map((item) => {
                  const pct = Math.round((item.count / maxErrorCount) * 100)
                  return (
                    <div key={item.type} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-foreground">{item.type}</span>
                        <span className="font-mono text-foreground-muted tnum">{item.count}×</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                        <div
                          className="h-full rounded-full bg-accent-purple transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </Card>
          </section>

          <section className="flex flex-col gap-2.5">
            <SectionHeader
              icon={<Keyboard size={15} />}
              title="Editor Activity"
              accent="blue"
              meta="Keystrokes, runs & focus"
            />
            <Card className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Keyboard size={11} /> Keystrokes
                </span>
                <span className="text-base font-bold font-mono text-foreground tnum">
                  {overview.totalKeystrokes.toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Activity size={11} /> Runs / Submits
                </span>
                <span className="text-base font-bold font-mono text-accent tnum">
                  {overview.totalRuns} / {overview.totalSubmissions}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Gauge size={11} /> Acceptance
                </span>
                <span className="text-base font-bold font-mono text-accent-green tnum">
                  {overview.acceptanceRate}%
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Eye size={11} /> Tab Switches
                </span>
                <span className="text-base font-bold font-mono text-accent-amber tnum">
                  {overview.avgTabSwitchesPerSession}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Sparkles size={11} /> Mentor / Resets
                </span>
                <span className="text-base font-bold font-mono text-accent-purple tnum">
                  {overview.totalMentorOpens} / {overview.totalResets}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-muted border border-line flex flex-col gap-0.5">
                <span className="text-[10px] font-medium text-foreground-muted flex items-center gap-1">
                  <Brain size={11} /> Paste Ratio
                </span>
                <span className="text-base font-bold font-mono text-foreground tnum">
                  {overview.pasteRatio}%
                </span>
              </div>
            </Card>
          </section>
        </div>

        {/* Right Column (1/3): Independence & Confidence */}
        <section className="flex flex-col gap-2.5">
          <SectionHeader
            icon={<ShieldCheck size={15} />}
            title="Independence & Confidence"
            accent="green"
          />
          <Card className="p-4 flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground-muted font-medium">Solve Independence</span>
                <span className="text-foreground-muted font-mono text-[11px]">{independence.totalSolvedSessions} solved</span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden flex">
                <div className="bg-accent-green h-full transition-all" style={{ width: `${soloPct}%` }} title={`Solo: ${soloPct}%`} />
                <div className="bg-accent-amber h-full transition-all" style={{ width: `${hintPct}%` }} title={`Hint-Assisted: ${hintPct}%`} />
                <div className="bg-accent-red h-full transition-all" style={{ width: `${peekPct}%` }} title={`Solution Peeked: ${peekPct}%`} />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-0.5 text-[11px]">
                <div className="rounded-lg bg-accent-green/5 border border-accent-green/20 p-2">
                  <div className="text-[10px] font-medium text-accent-green">Solo</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.independent}</div>
                </div>
                <div className="rounded-lg bg-accent-amber/5 border border-accent-amber/20 p-2">
                  <div className="text-[10px] font-medium text-accent-amber">Hint</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.hintAssisted}</div>
                </div>
                <div className="rounded-lg bg-accent-red/5 border border-accent-red/20 p-2">
                  <div className="text-[10px] font-medium text-accent-red">Peeked</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.solutionPeeked}</div>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-3 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground-muted">
                Post-Solve Confidence
              </span>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-surface-muted border border-line">
                  <div className="text-[10px] text-accent-red font-medium">Shaky</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{reflections.confidence.shaky}</div>
                </div>
                <div className="p-2 rounded-lg bg-surface-muted border border-line">
                  <div className="text-[10px] text-accent font-medium">Solid</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{reflections.confidence.solid}</div>
                </div>
                <div className="p-2 rounded-lg bg-surface-muted border border-line">
                  <div className="text-[10px] text-accent-green font-medium">Mastered</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{reflections.confidence.mastered}</div>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-3 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground-muted">
                Approach Breakdown
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-foreground-muted">
                <span>Optimal: <strong className="text-accent-green">{reflections.approach.optimal}</strong></span>
                <span>Brute: <strong className="text-accent-amber">{reflections.approach['brute-force']}</strong></span>
                <span>Hint: <strong className="text-accent-purple">{reflections.approach['needed-hint']}</strong></span>
              </div>
            </div>

            {complexity && (
              <div className="border-t border-line pt-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground-muted">
                    Big-O Quiz Accuracy
                  </span>
                  <span className="text-[11px] font-mono text-foreground-muted">
                    {complexity.totalGraded} graded
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent-green font-medium">Both</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{complexity.accuracyRate}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent font-medium">Time</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{complexity.timeAccuracyRate}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent-purple font-medium">Space</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{complexity.spaceAccuracyRate}%</div>
                  </div>
                </div>
              </div>
            )}

            {followUps && (
              <div className="border-t border-line pt-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground-muted">
                    Follow-Up Drills
                  </span>
                  <span className="text-[11px] font-mono text-foreground-muted">
                    {followUps.totalPassed}/{followUps.totalAttempts} passed
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent-amber font-medium">Pass Rate</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{followUps.passRate}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent-green font-medium">Cleared</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{followUps.sessionsPassed}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-muted border border-line">
                    <div className="text-[10px] text-accent font-medium">Unlock→Pass</div>
                    <div className="text-sm font-bold font-mono text-foreground tnum">{followUps.completionRate}%</div>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </section>
      </div>

      {/* Balanced 50/50 Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 relative z-10 items-stretch">
        <section className="flex flex-col gap-2.5">
          <SectionHeader
            icon={<TrendingUp size={15} />}
            title="Daily Coding Time"
            accent="green"
            meta="Last 14 active days"
          />
          <Card className="p-4 flex-1">
            {dailyTrend.length === 0 ? (
              <div className="py-6 text-center text-xs text-foreground-muted">
                Daily coding time appears once sessions are logged.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="overflow-x-auto no-scrollbar pb-1">
                  <div className="flex items-end gap-2 h-36 pt-3 min-w-[260px]">
                    {dailyTrend.map((day) => {
                      const heightPct = Math.max(8, Math.round((day.activeMinutes / maxDailyMins) * 100))
                      const isSelected = selectedDay === day.date
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => setSelectedDay((prev) => (prev === day.date ? null : day.date))}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer focus:outline-none"
                          title={`${day.date}: ${day.activeMinutes} min active, ${day.solved} solved (${day.independent} solo)`}
                        >
                          <span
                            className={`text-[9px] font-mono transition-opacity tnum ${
                              isSelected
                                ? 'opacity-100 text-accent-green font-bold'
                                : 'text-foreground-muted opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {day.activeMinutes}m
                          </span>
                          <div
                            className={`w-full max-w-[24px] rounded-t-sm bg-accent-green/80 border transition-colors ${
                              isSelected ? 'border-white' : 'border-accent-green/40'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className={`text-[9px] font-mono w-full text-center ${isSelected ? 'text-foreground font-bold' : 'text-foreground-muted'}`}>
                            {day.date.slice(5)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
                {(() => {
                  const activeDay = selectedDay ? dailyTrend.find((d) => d.date === selectedDay) : null
                  if (!activeDay) return null
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2 text-[11px]">
                      <span className="font-semibold text-foreground">{activeDay.date}</span>
                      <span className="text-foreground-muted font-mono tnum">
                        <strong className="text-accent-green">{activeDay.activeMinutes}m</strong> active · {activeDay.solved} solved ({activeDay.independent} solo)
                      </span>
                    </div>
                  )
                })()}
              </div>
            )}
          </Card>
        </section>

        <section className="flex flex-col gap-2.5">
          <SectionHeader
            icon={<Flame size={15} />}
            title="Activity by Hour"
            accent="amber"
            meta={peakHour ? `Peak: ${String(peakHour.hour).padStart(2, '0')}:00 (${peakHour.acceptanceRate}% AC)` : 'Hourly distribution'}
          />
          <Card className="p-4 flex flex-col gap-3 flex-1">
            <div className="flex items-end gap-1 h-36 pt-3">
              {hourlyPerformance.map((h) => {
                const activity = h.sessions + h.submissions
                const heightPct = activity > 0 ? Math.max(10, Math.round((activity / maxHourActivity) * 100)) : 4
                const isSelected = selectedHour === h.hour
                return (
                  <button
                    key={h.hour}
                    type="button"
                    onClick={() => setSelectedHour((prev) => (prev === h.hour ? null : h.hour))}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end cursor-pointer focus:outline-none"
                    title={`${String(h.hour).padStart(2, '0')}:00 — ${h.sessions} sessions, ${h.submissions} submissions (${h.acceptanceRate}% AC)`}
                  >
                    <div
                      className={`w-full rounded-t-sm transition-colors ${
                        isSelected
                          ? 'bg-accent-amber border border-white/60'
                          : activity > 0
                            ? 'bg-accent-amber/80'
                            : 'bg-surface-elevated'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    {h.hour % 4 === 0 ? (
                      <span className={`text-[9px] font-mono ${isSelected ? 'text-accent-amber font-bold' : 'text-foreground-muted'}`}>
                        {String(h.hour).padStart(2, '0')}
                      </span>
                    ) : (
                      <span className="text-[9px] text-transparent">.</span>
                    )}
                  </button>
                )
              })}
            </div>
            {(() => {
              const activeHour = selectedHour !== null ? hourlyPerformance.find((h) => h.hour === selectedHour) : null
              if (!activeHour) return null
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2 text-[11px]">
                  <span className="font-semibold text-accent-amber font-mono">{String(activeHour.hour).padStart(2, '0')}:00</span>
                  <span className="text-foreground-muted font-mono tnum">
                    {activeHour.sessions} sessions · {activeHour.submissions} submissions ({activeHour.acceptanceRate}% AC)
                  </span>
                </div>
              )
            })()}
          </Card>
        </section>
      </div>

      {/* Deep Diagnostic Panels: 3-Phase, Persistence, Edge-Case, Calibration, Churn, ROI, Recall, Fatigue, Idioms, Modes, Abandoned Queue */}
      <TelemetryDiagnosticPanels data={data} />

      {/* Row 4: Recent Coding Sessions Log */}
      <section className="flex flex-col gap-2.5 relative z-10">
        <SectionHeader
          icon={<Clock size={15} />}
          title="Recent Coding Sessions"
          accent="blue"
          meta={`${recentSessions.length} latest sessions`}
        />
        <Card className="p-4 overflow-x-auto">
          {recentSessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-foreground-muted">
              No coding sessions recorded yet.
            </div>
          ) : (
            <table className="w-full min-w-[560px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-text-tertiary font-geist">
                  <th className="py-2 pr-3">Problem</th>
                  <th className="py-2 px-2">Pattern</th>
                  <th className="py-2 px-2 text-right">Active</th>
                  <th className="py-2 px-2 text-right">Think</th>
                  <th className="py-2 px-2 text-right">Runs / Sub</th>
                  <th className="py-2 px-2 text-right">Status</th>
                  <th className="py-2 pl-2 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {recentSessions.map((s) => (
                  <tr
                    key={s.sessionId}
                    onClick={() => navigate(`/problem/${s.problemId}`)}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-text-primary flex items-center gap-1.5">
                        <span>{s.problemTitle}</span>
                        {s.mode === 'recall' && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-accent-amber/10 text-accent-amber border border-accent-amber/25 uppercase font-geist">
                            Recall
                          </span>
                        )}
                        {s.followUpSolved && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-accent-green/10 text-accent-green border border-accent-green/25 uppercase font-geist">
                            Part 2 ✓
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-text-tertiary font-geist">
                        {s.difficulty} · {s.keystrokeCount} keys · {s.tabSwitchCount} switches
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-text-secondary font-geist">{s.patternTag || '—'}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-text-primary tnum">{formatDuration(s.activeDurationMs)}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-text-tertiary tnum">{formatDuration(s.firstKeystrokeMs)}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-text-secondary tnum">
                      {s.runCount} / {s.submitCount}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {s.solved ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase font-geist ${
                            s.solvedIndependently
                              ? 'text-accent-green bg-accent-green/10 border-accent-green/30'
                              : 'text-accent-amber bg-accent-amber/10 border-accent-amber/30'
                          }`}
                        >
                          <CheckCircle2 size={10} />
                          {s.solvedIndependently ? 'Solo' : s.viewedSolution ? 'Peeked' : 'Assisted'}
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded-full border border-line bg-surface-muted/60 text-[10px] font-bold uppercase text-foreground-muted font-geist">
                          In Progress
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pl-2 text-right text-[11px] text-text-tertiary font-geist whitespace-nowrap">
                      {(() => {
                        try {
                          return formatDistanceToNow(new Date(s.startedAt), { addSuffix: true })
                        } catch {
                          return s.startedAt
                        }
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </section>
    </PageContainer>
  )
}
