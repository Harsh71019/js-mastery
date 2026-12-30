import React from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Target,
  Activity,
  ListChecks,
  ArrowLeft,
  ExternalLink,
  TrendingUp,
  AlertCircle,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DifficultyBadge } from '@/components/ui/Badge'
import type { Difficulty } from '@/types/problem'
import type { HydratedMockSession, HireRecommendation } from '@/types/mockSession'

interface MockScorecardViewProps {
  readonly data: HydratedMockSession
  readonly onBackToLobby: () => void
  readonly onStartAnother: () => void
}

const formatDuration = (ms: number | null | undefined): string => {
  if (ms === null || ms === undefined || ms <= 0) return '—'
  const totalSec = Math.round(ms / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs}s`
}

const hireStyle = (rec: HireRecommendation) => {
  switch (rec) {
    case 'Strong Hire':
      return {
        badge: 'border-accent-green/40 bg-accent-green/15 text-accent-green',
        ring: 'border-accent-green/40 text-accent-green',
        glow: 'shadow-[0_0_32px_-8px_rgba(34,197,94,0.45)]',
      }
    case 'Hire':
      return {
        badge: 'border-accent-blue/40 bg-accent-blue/15 text-accent-blue',
        ring: 'border-accent-blue/40 text-accent-blue',
        glow: 'shadow-[0_0_32px_-8px_rgba(59,130,246,0.45)]',
      }
    case 'Lean Hire':
      return {
        badge: 'border-accent-amber/40 bg-accent-amber/15 text-accent-amber',
        ring: 'border-accent-amber/40 text-accent-amber',
        glow: 'shadow-[0_0_32px_-8px_rgba(245,158,11,0.4)]',
      }
    default:
      return {
        badge: 'border-accent-red/40 bg-accent-red/15 text-accent-red',
        ring: 'border-accent-red/40 text-accent-red',
        glow: 'shadow-[0_0_32px_-8px_rgba(239,68,68,0.4)]',
      }
  }
}

const barColor = (score: number): string => {
  if (score >= 85) return 'bg-accent-green'
  if (score >= 70) return 'bg-accent-blue'
  if (score >= 55) return 'bg-accent-amber'
  return 'bg-accent-red'
}

export const MockScorecardView = ({
  data,
  onBackToLobby,
  onStartAnother,
}: MockScorecardViewProps): React.JSX.Element => {
  const { session } = data
  const sc = session.scorecard

  if (!sc) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 text-center space-y-4">
        <p className="text-sm text-foreground-muted">Scorecard is not available for this session.</p>
        <Button onClick={onBackToLobby}>Back to Mock Lobby</Button>
      </div>
    )
  }

  const style = hireStyle(sc.hireRecommendation)

  const rubricItems = [
    { label: 'Problem Solving', value: sc.rubric.problemSolving, weight: '40%' },
    { label: 'Coding Execution', value: sc.rubric.codingExecution, weight: '20%' },
    { label: 'Edge-Case Rigor', value: sc.rubric.edgeCaseRigor, weight: '15%' },
    { label: 'Independence', value: sc.rubric.independence, weight: '15%' },
    { label: 'Time Management', value: sc.rubric.timeManagement, weight: '10%' },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 pb-safe space-y-6">
      {/* Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-0 px-2 -ml-2 text-xs font-semibold text-foreground-muted hover:text-foreground transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to Mock Lobby
        </button>
        <Button variant="primary" size="sm" onClick={onStartAnother} className="min-h-11 sm:min-h-0">
          <RotateCcw size={13} />
          New Timed Session
        </Button>
      </div>

      {/* Hero Scorecard Banner */}
      <div
        className={`rounded-3xl border border-line bg-surface-muted/50 p-4 sm:p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 ${style.glow}`}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="rounded-full border border-line bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
              {session.mode === 'oa' ? 'Online Assessment' : 'Mock Interview'} Scorecard
            </span>
            <span className={`rounded-full border px-3 py-0.5 text-xs font-bold font-geist ${style.badge}`}>
              {sc.hireRecommendation}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {sc.problemsSolved} of {sc.totalProblems} Problem{sc.totalProblems > 1 ? 's' : ''} Accepted
          </h1>
          <p className="text-xs sm:text-sm text-foreground-muted">
            Completed in <span className="text-foreground font-semibold">{formatDuration(sc.totalDurationMs)}</span> ({sc.timeUsedPct}% of {session.durationMinutes}m budget) · Status:{' '}
            <span className="uppercase font-geist text-foreground">{session.status}</span>
          </p>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <div
            className={`grid h-24 w-24 place-items-center rounded-2xl border-2 bg-bg-secondary/80 ${style.ring}`}
          >
            <div className="text-center">
              <div className="text-3xl font-bold font-geist tnum leading-none">
                {sc.overallScore}
              </div>
              <div className="text-[10px] uppercase tracking-widest text-foreground-muted mt-1 font-geist">
                / 100
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <Award size={12} className="text-accent-green" /> Pass Rate
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {sc.metrics.passRatePct}%
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <Clock size={12} className="text-accent-blue" /> 1st Keystroke
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {formatDuration(sc.metrics.avgTimeToFirstKeystrokeMs)}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <ShieldCheck size={12} className="text-accent-purple" /> Independence
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {sc.metrics.independenceScore}/100
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <Target size={12} className="text-accent-amber" /> Edge Cases
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {sc.metrics.edgeCaseCoveragePct}%
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <Activity size={12} className="text-accent-red" /> Run/Fail Ratio
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {Math.round(sc.metrics.runFailRatio * 100)}%
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
            <ListChecks size={12} className="text-accent-blue" /> Checklist
          </div>
          <div className="mt-2 text-xl font-bold font-geist text-foreground tnum">
            {sc.metrics.checklistCompletionPct}%
          </div>
        </div>
      </div>

      {/* Rubric + Strengths/Improvements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 5-Axis FAANG Rubric */}
        <div className="rounded-2xl border border-line bg-surface-muted/35 p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-foreground-muted font-geist">
            FAANG Hiring Committee Rubric
          </h2>
          <div className="space-y-3.5">
            {rubricItems.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {item.label}{' '}
                    <span className="text-[10px] text-foreground-muted font-geist">
                      ({item.weight})
                    </span>
                  </span>
                  <span className="font-bold font-geist text-foreground tnum">{item.value}/100</span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${barColor(item.value)}`}
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Signals & Actionable Feedback */}
        <div className="rounded-2xl border border-line bg-surface-muted/35 p-5 space-y-5">
          <div className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-accent-green font-geist">
              <TrendingUp size={13} /> Positive Signals
            </h2>
            {sc.strengths.length > 0 ? (
              <ul className="space-y-2">
                {sc.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-foreground-muted">
                    <CheckCircle2 size={14} className="text-accent-green shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-foreground-muted">Complete more test cases and phases to surface strong hire signals.</p>
            )}
          </div>

          <div className="border-t border-line pt-4 space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-accent-amber font-geist">
              <AlertCircle size={13} /> Focus Areas Next Round
            </h2>
            {sc.improvements.length > 0 ? (
              <ul className="space-y-2">
                {sc.improvements.map((imp, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-foreground-muted">
                    <AlertCircle size={14} className="text-accent-amber shrink-0 mt-0.5" />
                    <span>{imp}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-foreground-muted">Outstanding round — keep pushing on harder problem sets!</p>
            )}
          </div>
        </div>
      </div>

      {/* Per-Problem Breakdown */}
      <div className="rounded-2xl border border-line bg-surface-muted/35 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-foreground-muted font-geist">
            Per-Problem Telemetry Breakdown
          </h2>
          <span className="text-[11px] text-foreground-muted">
            Solutions &amp; hints are now unlocked for post-mortem review
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sc.perProblem.map((p, idx) => {
            const passed = p.verdict === 'accepted'
            return (
              <div
                key={p.problemId}
                className="rounded-2xl border border-line bg-bg-secondary/70 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-geist font-bold text-foreground-muted">
                        Q{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-foreground truncate">{p.title}</h3>
                      <DifficultyBadge difficulty={p.difficulty as Difficulty} />
                    </div>
                    <p className="text-[11px] text-foreground-muted mt-0.5 font-geist">
                      Pattern: <span className="text-accent-blue">{p.patternTag}</span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase font-geist shrink-0 ${
                      passed
                        ? 'border-accent-green/30 bg-accent-green/12 text-accent-green'
                        : 'border-accent-red/30 bg-accent-red/12 text-accent-red'
                    }`}
                  >
                    {passed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                    {p.verdict}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-geist">
                  <div className="rounded-lg bg-white/[0.03] border border-white/5 px-2.5 py-2">
                    <div className="text-foreground-muted text-[10px]">Tests</div>
                    <div className="font-bold text-foreground tnum">
                      {p.passedTests}/{p.totalTests}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/5 px-2.5 py-2">
                    <div className="text-foreground-muted text-[10px]">Hidden</div>
                    <div className="font-bold text-foreground tnum">
                      {p.hiddenTestsPassed}/{p.hiddenTestsTotal}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/5 px-2.5 py-2">
                    <div className="text-foreground-muted text-[10px]">1st Keystroke</div>
                    <div className="font-bold text-foreground tnum">
                      {formatDuration(p.timeToFirstKeystrokeMs)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/5 px-2.5 py-2">
                    <div className="text-foreground-muted text-[10px]">Runs / Fails</div>
                    <div className="font-bold text-foreground tnum">
                      {p.runCount} / {p.runsFailedCount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs">
                  <span className="text-foreground-muted font-geist text-[11px]">
                    Checklist: {p.checklistCompleted}/{p.checklistTotal} · Edge Cases: {p.edgeCaseCoveragePct}%
                  </span>
                  <Link
                    to={`/problem/${encodeURIComponent(p.problemId)}`}
                    className="inline-flex items-center gap-1 min-h-11 sm:min-h-0 text-xs font-semibold text-accent-blue hover:underline"
                  >
                    Review Solution
                    <ExternalLink size={12} />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
