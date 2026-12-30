import React, { useEffect, useState } from 'react'
import {
  Clock,
  ShieldAlert,
  Play,
  SlidersHorizontal,
  Building2,
  Tag,
  Gauge,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Lock,
  EyeOff,
  History,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fetchWithRetry } from '@/utils/apiClient'
import type { Difficulty } from '@/types/problem'
import type {
  HydratedMockSession,
  MockSession,
  MockSessionMode,
  StartMockSessionRequest,
} from '@/types/mockSession'

interface MockSetupLobbyProps {
  readonly sessions: readonly MockSession[]
  readonly activeSession: HydratedMockSession | null
  readonly loading: boolean
  readonly onStartSession: (req: StartMockSessionRequest) => Promise<void>
  readonly onResumeActive: (active: HydratedMockSession) => void
  readonly onAbandonActive: (sessionId: string) => Promise<void>
  readonly onOpenScorecard: (sessionId: string) => void
}

interface CountOption {
  slug?: string
  tag?: string
  count: number
}

const DIFFICULTIES: readonly Difficulty[] = ['Easy', 'Medium', 'Hard', 'Beginner']

const formatCompanyLabel = (slug: string): string =>
  slug.charAt(0).toUpperCase() + slug.slice(1)

const recommendationColor = (rec?: string): string => {
  if (rec === 'Strong Hire') return 'text-accent-green bg-accent-green/12 border-accent-green/30'
  if (rec === 'Hire') return 'text-accent-blue bg-accent-blue/12 border-accent-blue/30'
  if (rec === 'Lean Hire') return 'text-accent-amber bg-accent-amber/12 border-accent-amber/30'
  return 'text-accent-red bg-accent-red/12 border-accent-red/30'
}

export const MockSetupLobby = ({
  sessions,
  activeSession,
  loading,
  onStartSession,
  onResumeActive,
  onAbandonActive,
  onOpenScorecard,
}: MockSetupLobbyProps): React.JSX.Element => {
  const [mode, setMode] = useState<MockSessionMode>('mock_interview')
  const [durationMinutes, setDurationMinutes] = useState<number>(45)
  const [problemCount, setProblemCount] = useState<number>(1)
  const [company, setCompany] = useState<string>('')
  const [difficulty, setDifficulty] = useState<string>('')
  const [patternTag, setPatternTag] = useState<string>('')
  const [preferUnseen, setPreferUnseen] = useState<boolean>(true)
  const [starting, setStarting] = useState<boolean>(false)
  const [abandoning, setAbandoning] = useState<boolean>(false)
  const [startError, setStartError] = useState<string | null>(null)

  const [companies, setCompanies] = useState<Array<{ slug: string; count: number }>>([])
  const [patterns, setPatterns] = useState<Array<{ tag: string; count: number }>>([])

  useEffect(() => {
    let mounted = true
    const loadFilters = async () => {
      try {
        const [compRes, patRes] = await Promise.all([
          fetchWithRetry('/api/problems/companies/counts'),
          fetchWithRetry('/api/problems/patterns'),
        ])
        if (compRes.ok) {
          const json = (await compRes.json()) as { data?: CountOption[] }
          if (mounted && Array.isArray(json.data)) {
            setCompanies(
              json.data
                .filter((c): c is { slug: string; count: number } => Boolean(c.slug))
                .slice(0, 20),
            )
          }
        }
        if (patRes.ok) {
          const json = (await patRes.json()) as { data?: CountOption[] }
          if (mounted && Array.isArray(json.data)) {
            setPatterns(
              json.data
                .filter((p): p is { tag: string; count: number } => Boolean(p.tag))
                .slice(0, 30),
            )
          }
        }
      } catch {
        // Non-blocking filter metadata fetch
      }
    }
    void loadFilters()
    return () => {
      mounted = false
    }
  }, [])

  const selectPreset = (nextMode: MockSessionMode) => {
    setMode(nextMode)
    if (nextMode === 'mock_interview') {
      setDurationMinutes(45)
      setProblemCount(1)
    } else {
      setDurationMinutes(60)
      setProblemCount(2)
    }
  }

  const handleStart = async () => {
    setStarting(true)
    setStartError(null)
    try {
      await onStartSession({
        mode,
        durationMinutes,
        problemCount,
        ...(company ? { company } : {}),
        ...(difficulty ? { difficulty: difficulty as Difficulty } : {}),
        ...(patternTag ? { patternTag } : {}),
        preferUnseen,
      })
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unable to start mock session')
    } finally {
      setStarting(false)
    }
  }

  const handleAbandon = async (sessionId: string) => {
    setAbandoning(true)
    try {
      await onAbandonActive(sessionId)
    } finally {
      setAbandoning(false)
    }
  }

  const pastSessions = sessions.filter((s) => s.status !== 'active')

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-blue/25 bg-accent-blue/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-accent-blue font-geist mb-2">
            <Clock size={12} />
            FAANG Timed Simulation
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Mock Interview &amp; Online Assessment
          </h1>
          <p className="text-sm text-foreground-muted mt-1 max-w-2xl">
            Train under strict FAANG interview pressure. Hints, skeleton hints, solution tabs, and JS Mentor stay locked while the clock is running.
          </p>
        </div>
      </div>

      {/* Active Session Resume Banner */}
      {activeSession && (
        <div className="rounded-2xl border border-accent-amber/35 bg-accent-amber/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-amber/15 text-accent-amber border border-accent-amber/30">
              <AlertTriangle size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-foreground">
                  Active {activeSession.session.mode === 'oa' ? 'Online Assessment' : 'Mock Interview'} in Progress
                </span>
                <span className="rounded-full bg-accent-amber/20 px-2 py-0.5 text-[10px] font-geist font-bold uppercase tracking-wider text-accent-amber">
                  {activeSession.session.problems.length} Problem{activeSession.session.problems.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-xs text-foreground-muted mt-1">
                Started {new Date(activeSession.session.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Expires {new Date(activeSession.session.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="danger"
              size="sm"
              isLoading={abandoning}
              onClick={() => void handleAbandon(activeSession.session.sessionId)}
              className="max-lg:min-h-11"
            >
              <Trash2 size={13} />
              End &amp; Grade
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onResumeActive(activeSession)}
              className="max-lg:min-h-11"
            >
              Resume Session
              <ArrowRight size={13} />
            </Button>
          </div>
        </div>
      )}

      {/* Preset Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => selectPreset('mock_interview')}
          className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
            mode === 'mock_interview'
              ? 'border-accent-blue/60 bg-accent-blue/[0.08] shadow-[0_0_24px_-8px_rgba(59,130,246,0.45)]'
              : 'border-line bg-surface-muted/40 hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-blue/30 bg-accent-blue/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-accent-blue font-geist">
              45 MIN · 1–2 PROBLEMS
            </span>
            {mode === 'mock_interview' && (
              <CheckCircle2 size={18} className="text-accent-blue" />
            )}
          </div>
          <h2 className="text-lg font-bold text-foreground">Live Mock Interview</h2>
          <p className="text-xs text-foreground-muted mt-1.5 leading-relaxed">
            Simulates a 45-minute technical phone or onsite round. Visible test cases can be run while iterating, paired with the 6-phase FAANG checklist.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-foreground-muted font-geist">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] border border-white/5 px-2 py-1">
              <Lock size={11} className="text-accent-amber" /> Hints &amp; Solution Locked
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] border border-white/5 px-2 py-1">
              <CheckCircle2 size={11} className="text-accent-green" /> Visible Tests Enabled
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectPreset('oa')}
          className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
            mode === 'oa'
              ? 'border-accent-purple/60 bg-accent-purple/[0.08] shadow-[0_0_24px_-8px_rgba(168,85,247,0.45)]'
              : 'border-line bg-surface-muted/40 hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-purple/30 bg-accent-purple/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-accent-purple font-geist">
              60 MIN · STRICT OA
            </span>
            {mode === 'oa' && (
              <CheckCircle2 size={18} className="text-accent-purple" />
            )}
          </div>
          <h2 className="text-lg font-bold text-foreground">Online Assessment (OA) Mode</h2>
          <p className="text-xs text-foreground-muted mt-1.5 leading-relaxed">
            Simulates HackerRank / CodeSignal FAANG screens. All hints are locked and test verdicts remain hidden until your final submission.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-foreground-muted font-geist">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] border border-white/5 px-2 py-1">
              <Lock size={11} className="text-accent-amber" /> Hints &amp; Mentor Locked
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] border border-white/5 px-2 py-1">
              <EyeOff size={11} className="text-accent-purple" /> Results Hidden Until Submit
            </span>
          </div>
        </button>
      </div>

      {/* Configuration & Filters */}
      <div className="rounded-2xl border border-line bg-surface-muted/40 p-5 space-y-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground-muted font-geist">
          <SlidersHorizontal size={13} className="text-accent-blue" />
          Session Parameters &amp; Filters
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Target Company */}
          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground-muted">
              <Building2 size={12} /> Target Company
            </span>
            <select
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="min-h-11 sm:min-h-0 rounded-xl border border-line bg-bg-secondary px-3 py-2 text-xs text-foreground outline-none focus:border-accent-blue"
            >
              <option value="">Any Company</option>
              {companies.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {formatCompanyLabel(c.slug)} ({c.count})
                </option>
              ))}
            </select>
          </label>

          {/* Difficulty */}
          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground-muted">
              <Gauge size={12} /> Difficulty
            </span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="min-h-11 sm:min-h-0 rounded-xl border border-line bg-bg-secondary px-3 py-2 text-xs text-foreground outline-none focus:border-accent-blue"
            >
              <option value="">Any Difficulty</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          {/* Pattern */}
          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground-muted">
              <Tag size={12} /> Pattern
            </span>
            <select
              value={patternTag}
              onChange={(e) => setPatternTag(e.target.value)}
              className="min-h-11 sm:min-h-0 rounded-xl border border-line bg-bg-secondary px-3 py-2 text-xs text-foreground outline-none focus:border-accent-blue"
            >
              <option value="">Any Pattern</option>
              {patterns.map((p) => (
                <option key={p.tag} value={p.tag}>
                  {p.tag} ({p.count})
                </option>
              ))}
            </select>
          </label>

          {/* Problem Count & Clock */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-foreground-muted">Problems</span>
              <select
                value={problemCount}
                onChange={(e) => setProblemCount(Number(e.target.value))}
                className="min-h-11 sm:min-h-0 rounded-xl border border-line bg-bg-secondary px-2.5 py-2 text-xs text-foreground outline-none focus:border-accent-blue"
              >
                <option value={1}>1 Problem</option>
                <option value={2}>2 Problems</option>
                <option value={3}>3 Problems</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-foreground-muted">Clock (min)</span>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-11 sm:min-h-0 rounded-xl border border-line bg-bg-secondary px-2.5 py-2 text-xs text-foreground outline-none focus:border-accent-blue"
              >
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min</option>
                <option value={75}>75 min</option>
                <option value={90}>90 min</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-line">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={preferUnseen}
              onChange={(e) => setPreferUnseen(e.target.checked)}
              className="h-4 w-4 rounded border-line bg-bg-secondary accent-accent-blue"
            />
            <span className="text-xs text-foreground-muted flex items-center gap-1.5">
              <Sparkles size={13} className="text-accent-blue" />
              Prioritize unseen problems (falls back to solved if filter pool is small)
            </span>
          </label>

          <Button
            variant="primary"
            size="lg"
            isLoading={starting}
            onClick={() => void handleStart()}
            className="w-full sm:w-auto min-h-11"
          >
            <Play size={15} />
            Start {mode === 'oa' ? '60-Min OA' : 'Mock Interview'}
          </Button>
        </div>

        {startError && (
          <div className="rounded-xl border border-accent-red/30 bg-accent-red/10 px-3.5 py-2.5 text-xs text-accent-red flex items-center gap-2">
            <ShieldAlert size={14} />
            {startError}
          </div>
        )}
      </div>

      {/* Past Sessions & Scorecards */}
      <div className="rounded-2xl border border-line bg-surface-muted/30 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground-muted font-geist">
            <History size={13} className="text-accent-blue" />
            Recent Mock Scorecards
          </div>
          <span className="text-[11px] font-geist text-foreground-muted">
            {pastSessions.length} completed
          </span>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-foreground-muted font-geist animate-pulse">
            Loading session history…
          </div>
        ) : pastSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-8 px-4 text-center">
            <p className="text-sm font-medium text-foreground">No mock interviews graded yet</p>
            <p className="text-xs text-foreground-muted mt-1">
              Complete a timed session to unlock your FAANG scorecard and telemetry breakdown.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {pastSessions.map((session) => {
              const sc = session.scorecard
              return (
                <button
                  key={session.sessionId}
                  type="button"
                  onClick={() => onOpenScorecard(session.sessionId)}
                  className="w-full py-3.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-white/[0.02] rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-bg-secondary font-geist text-sm font-bold text-foreground tnum">
                      {sc ? sc.overallScore : '—'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {session.mode === 'oa' ? 'Online Assessment' : 'Mock Interview'}
                        </span>
                        <span className="text-[10px] font-geist uppercase tracking-wider px-2 py-0.5 rounded-full border border-line bg-white/[0.03] text-foreground-muted">
                          {session.durationMinutes}m · {session.problems.length}Q
                        </span>
                        {session.filters.company && (
                          <span className="text-[10px] font-geist uppercase tracking-wider px-2 py-0.5 rounded-full border border-accent-blue/25 bg-accent-blue/10 text-accent-blue">
                            {session.filters.company}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-foreground-muted truncate mt-0.5">
                        {session.problems.map((p) => p.title).join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                    {sc && (
                      <>
                        <span className="text-xs font-geist text-foreground-muted tnum">
                          {sc.problemsSolved}/{sc.totalProblems} solved
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold font-geist ${recommendationColor(sc.hireRecommendation)}`}
                        >
                          {sc.hireRecommendation}
                        </span>
                      </>
                    )}
                    <span className="text-[11px] text-foreground-muted font-geist">
                      {new Date(session.startedAt).toLocaleDateString()}
                    </span>
                    <ArrowRight size={14} className="text-foreground-muted" />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
