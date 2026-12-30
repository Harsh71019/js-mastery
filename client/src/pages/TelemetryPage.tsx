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
import { useTelemetryDashboard } from '@/hooks/useTelemetryDashboard'
import { PageContainer } from '@/components/ui/PageContainer'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Button } from '@/components/ui/Button'
import { StatCard } from '@/components/progress/StatCard'
import { BlurText, ShinyText } from '@/components/bits'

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
  const { data, isLoading, error, refetch } = useTelemetryDashboard()
  const [selectedDay, setSelectedDay] = React.useState<string | null>(null)
  const [selectedHour, setSelectedHour] = React.useState<number | null>(null)

  if (isLoading) {
    return (
      <PageContainer className="flex flex-col gap-6 pb-24">
        <div className="h-64 flex flex-col items-center justify-center gap-4">
          <div className="w-8 h-8 border-2 border-dashed border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
          <span className="font-geist text-[10px] font-bold uppercase tracking-[0.22em] text-text-tertiary animate-pulse">
            Aggregating Coding Telemetry...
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
          <p className="text-sm text-text-primary font-semibold">Could not load telemetry dashboard</p>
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
    <PageContainer className="flex flex-col gap-8 relative pb-32">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1 relative z-10">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="live-dot text-accent-blue" aria-hidden="true" />
            <ShinyText
              text="PERSONAL PERFORMANCE TELEMETRY"
              className="font-geist text-[10px] font-bold uppercase tracking-[0.26em]"
            />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            <BlurText text="Coding Lab Telemetry" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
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
      </div>

      {/* Overview KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 relative z-10">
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
              Telemetry Collector Ready
            </span>
            <p className="text-xs text-text-secondary max-w-2xl">
              Open any coding problem and write code — YeetCode now automatically records active coding time,
              think-to-code latency, keystrokes, hints, solution peeks, error DNA, and post-solve confidence.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => navigate('/problems')}>
            Start a Session →
          </Button>
        </Card>
      )}

      {/* Row 1: Weakness / Blindspot Detector + Independence & Reflections */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 relative z-10">
        <section className="xl:col-span-2 flex flex-col gap-4">
          <SectionHeader
            icon={<Target size={16} />}
            title="Weakness & Blindspot Detector"
            accent="amber"
            meta="Ranked by Struggle Score"
          />
          <Card className="p-3 sm:p-5 flex flex-col gap-3">
            {patternBreakdown.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-tertiary font-geist">
                Complete coding sessions to rank your weakest patterns automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-text-tertiary font-geist">
                      <th className="py-2 pr-3">Pattern</th>
                      <th className="py-2 px-2 text-right">Sessions</th>
                      <th className="py-2 px-2 text-right">Solo %</th>
                      <th className="py-2 px-2 text-right">Peek %</th>
                      <th className="py-2 px-2 text-right">Avg Time</th>
                      <th className="py-2 px-2 text-right">Struggle</th>
                      <th className="py-2 pl-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {patternBreakdown.slice(0, 10).map((row) => (
                      <tr key={row.patternTag} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-text-primary">{row.patternTag}</div>
                          <div className="text-[10px] text-text-tertiary font-geist">
                            {row.uniqueProblems} problem{row.uniqueProblems === 1 ? '' : 's'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-text-secondary tnum">{row.sessions}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-accent-green tnum">{row.independentRate}%</td>
                        <td className="py-2.5 px-2 text-right font-mono text-accent-amber tnum">{row.solutionPeekRate}%</td>
                        <td className="py-2.5 px-2 text-right font-mono text-text-secondary tnum">{formatDuration(row.avgActiveMs)}</td>
                        <td className="py-2.5 px-2 text-right">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold font-mono tnum ${struggleColor(row.struggleScore)}`}>
                            {row.struggleScore}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/patterns/${encodeURIComponent(row.patternTag)}`)}
                            className="inline-flex items-center justify-center rounded-full border border-accent/25 bg-accent/10 min-h-10 sm:min-h-0 px-3 sm:px-2.5 sm:py-1 text-[10px] font-bold uppercase tracking-wider text-accent hover:bg-accent/20 transition-colors cursor-pointer font-geist whitespace-nowrap"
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

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<ShieldCheck size={16} />}
            title="Independence & Confidence"
            accent="green"
          />
          <Card className="p-3 sm:p-5 flex flex-col gap-5 flex-1">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-geist">
                <span className="text-foreground-muted uppercase tracking-wider font-bold">Solve Independence</span>
                <span className="text-foreground-muted font-mono">{independence.totalSolvedSessions} solved sessions</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/5 overflow-hidden flex">
                <div className="bg-accent-green h-full transition-all" style={{ width: `${soloPct}%` }} title={`Solo: ${soloPct}%`} />
                <div className="bg-accent-amber h-full transition-all" style={{ width: `${hintPct}%` }} title={`Hint-Assisted: ${hintPct}%`} />
                <div className="bg-accent-red h-full transition-all" style={{ width: `${peekPct}%` }} title={`Solution Peeked: ${peekPct}%`} />
              </div>
              <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-2xl bg-accent-green/5 border border-accent-green/20 p-2.5">
                  <div className="text-[9px] uppercase font-bold text-accent-green font-geist">Solo</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.independent}</div>
                </div>
                <div className="rounded-2xl bg-accent-amber/5 border border-accent-amber/20 p-2.5">
                  <div className="text-[9px] uppercase font-bold text-accent-amber font-geist">Hint</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.hintAssisted}</div>
                </div>
                <div className="rounded-2xl bg-accent-red/5 border border-accent-red/20 p-2.5">
                  <div className="text-[9px] uppercase font-bold text-accent-red font-geist">Peeked</div>
                  <div className="text-base font-bold font-mono text-foreground tnum">{independence.solutionPeeked}</div>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-4 flex flex-col gap-2.5">
              <span className="text-[10px] uppercase tracking-wider font-bold text-foreground-muted font-geist">
                Post-Solve Self-Confidence
              </span>
              <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                  <div className="text-[10px] text-accent-red font-bold uppercase font-geist">Shaky</div>
                  <div className="text-lg font-bold font-mono text-foreground tnum">{reflections.confidence.shaky}</div>
                </div>
                <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                  <div className="text-[10px] text-accent font-bold uppercase font-geist">Solid</div>
                  <div className="text-lg font-bold font-mono text-foreground tnum">{reflections.confidence.solid}</div>
                </div>
                <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                  <div className="text-[10px] text-accent-green font-bold uppercase font-geist">Mastered</div>
                  <div className="text-lg font-bold font-mono text-foreground tnum">{reflections.confidence.mastered}</div>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4 flex flex-col gap-2">
              <span className="text-[10px] uppercase tracking-wider font-bold text-text-tertiary font-geist">
                Approach Breakdown
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-text-secondary">
                <span>Optimal: <strong className="text-accent-green">{reflections.approach.optimal}</strong></span>
                <span>Brute: <strong className="text-accent-amber">{reflections.approach['brute-force']}</strong></span>
                <span>Hint: <strong className="text-purple-400">{reflections.approach['needed-hint']}</strong></span>
              </div>
            </div>

            {complexity && (
              <div className="border-t border-white/10 pt-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-text-tertiary font-geist">
                    Big-O Quiz Accuracy
                  </span>
                  <span className="text-[11px] font-mono text-foreground-muted">
                    {complexity.totalGraded} graded
                  </span>
                </div>
                <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-green font-bold uppercase font-geist">Both</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{complexity.accuracyRate}%</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-blue font-bold uppercase font-geist">Time</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{complexity.timeAccuracyRate}%</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-purple font-bold uppercase font-geist">Space</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{complexity.spaceAccuracyRate}%</div>
                  </div>
                </div>
              </div>
            )}

            {followUps && (
              <div className="border-t border-white/10 pt-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-text-tertiary font-geist">
                    Follow-Up Escalation Drills
                  </span>
                  <span className="text-[11px] font-mono text-foreground-muted">
                    {followUps.totalPassed}/{followUps.totalAttempts} passed
                  </span>
                </div>
                <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-amber font-bold uppercase font-geist">Pass Rate</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{followUps.passRate}%</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-green font-bold uppercase font-geist">Cleared</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{followUps.sessionsPassed}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-muted/60 border border-line">
                    <div className="text-[10px] text-accent-blue font-bold uppercase font-geist">Unlock→Pass</div>
                    <div className="text-base font-bold font-mono text-foreground tnum">{followUps.completionRate}%</div>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </section>
      </div>

      {/* Row 2: Error DNA + Coding Behavior & Focus Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 relative z-10">
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Bug size={16} />}
            title="Error DNA"
            accent="purple"
            meta="Most frequent failure modes"
          />
          <Card className="p-5 flex flex-col gap-3">
            {errorDna.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-tertiary font-geist">
                No runtime or logic errors recorded yet.
              </div>
            ) : (
              errorDna.map((item) => {
                const pct = Math.round((item.count / maxErrorCount) * 100)
                return (
                  <div key={item.type} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-text-primary">{item.type}</span>
                      <span className="font-mono text-text-tertiary tnum">{item.count}×</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent-purple to-accent-red transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Keyboard size={16} />}
            title="Editor & Focus Telemetry"
            accent="blue"
            meta="Deep behavioral signals"
          />
          <Card className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Keyboard size={11} /> Keystrokes
              </span>
              <span className="text-lg font-bold font-mono text-foreground tnum">
                {overview.totalKeystrokes.toLocaleString()}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Activity size={11} /> Runs / Submits
              </span>
              <span className="text-lg font-bold font-mono text-accent tnum">
                {overview.totalRuns} / {overview.totalSubmissions}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Gauge size={11} /> Acceptance
              </span>
              <span className="text-lg font-bold font-mono text-accent-green tnum">
                {overview.acceptanceRate}%
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Eye size={11} /> Tab Switches / Sess
              </span>
              <span className="text-lg font-bold font-mono text-accent-amber tnum">
                {overview.avgTabSwitchesPerSession}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Sparkles size={11} /> Mentor / Resets
              </span>
              <span className="text-lg font-bold font-mono text-accent-purple tnum">
                {overview.totalMentorOpens} / {overview.totalResets}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-surface-muted/60 border border-line flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-foreground-muted font-geist flex items-center gap-1">
                <Brain size={11} /> Paste Ratio
              </span>
              <span className="text-lg font-bold font-mono text-foreground tnum">
                {overview.pasteRatio}%
              </span>
            </div>
          </Card>
        </section>
      </div>

      {/* Row 3: Daily Active Coding Velocity + Hourly Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 relative z-10">
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<TrendingUp size={16} />}
            title="Daily Active Coding Minutes"
            accent="green"
            meta="Last 14 active days"
          />
          <Card className="p-4 sm:p-5">
            {dailyTrend.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-tertiary font-geist">
                Daily coding velocity appears once sessions are logged.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="overflow-x-auto no-scrollbar pb-1">
                  <div className="flex items-end gap-2 h-40 pt-4 min-w-[520px]">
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
                                : 'text-text-tertiary opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            {day.activeMinutes}m
                          </span>
                          <div
                            className={`w-full max-w-[28px] rounded-t-md bg-gradient-to-t from-accent-blue/40 to-accent-green/80 border transition-all group-hover:brightness-125 ${
                              isSelected ? 'border-accent-green brightness-125 ring-1 ring-accent-green/50' : 'border-accent-green/30'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className={`text-[9px] font-mono w-full text-center ${isSelected ? 'text-foreground font-bold' : 'text-text-tertiary'}`}>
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
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-[11px] font-geist">
                      <span className="font-bold text-foreground">{activeDay.date}</span>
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

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Flame size={16} />}
            title="24h Performance Clock"
            accent="amber"
            meta={peakHour ? `Peak: ${String(peakHour.hour).padStart(2, '0')}:00 (${peakHour.acceptanceRate}% AC)` : 'Hourly distribution'}
          />
          <Card className="p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-end gap-1 h-40 pt-4">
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
                      className={`w-full rounded-t transition-all ${
                        isSelected
                          ? 'bg-accent-amber border border-white/60 brightness-125'
                          : activity > 0
                            ? 'bg-accent-amber/70 border border-accent-amber/40'
                            : 'bg-white/[0.04]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    {h.hour % 4 === 0 ? (
                      <span className={`text-[9px] font-mono ${isSelected ? 'text-accent-amber font-bold' : 'text-text-tertiary'}`}>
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
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-[11px] font-geist">
                  <span className="font-bold text-accent-amber font-mono">{String(activeHour.hour).padStart(2, '0')}:00</span>
                  <span className="text-foreground-muted font-mono tnum">
                    {activeHour.sessions} sessions · {activeHour.submissions} submissions ({activeHour.acceptanceRate}% AC)
                  </span>
                </div>
              )
            })()}
          </Card>
        </section>
      </div>

      {/* Row 4: Recent Coding Sessions Log */}
      <section className="flex flex-col gap-4 relative z-10">
        <SectionHeader
          icon={<Clock size={16} />}
          title="Recent Coding Sessions"
          accent="blue"
          meta={`${recentSessions.length} latest sessions`}
        />
        <Card className="p-3 sm:p-5 overflow-x-auto">
          {recentSessions.length === 0 ? (
            <div className="py-10 text-center text-xs text-text-tertiary font-geist">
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
