import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Flame,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react'
import { fetchFlashDrillDeck, type RecordDrillAttemptInput } from '@/hooks/usePatternRoadmap'
import { useLightweightTelemetry } from '@/hooks/useLightweightTelemetry'
import type {
  FlashDrillCard,
  FlashDrillStats,
  PatternNodeId,
  PatternRoadmapNode,
} from '@/types/patternRoadmap'

interface PatternFlashDrillProps {
  readonly nodes: readonly PatternRoadmapNode[]
  readonly initialPatternId?: PatternNodeId | 'all'
  readonly lifetimeStats: FlashDrillStats
  readonly onRecordAttempt: (input: RecordDrillAttemptInput) => void
  readonly onBackToRoadmap: () => void
}

interface SessionResultItem {
  readonly card: FlashDrillCard
  readonly selectedPatternId: PatternNodeId | null
  readonly selectedDataStructure: string | null
  readonly patternCorrect: boolean
  readonly dsCorrect: boolean
  readonly timedOut: boolean
  readonly elapsedSeconds: number
}

type DrillPhase = 'lobby' | 'loading' | 'active' | 'revealed' | 'summary'

const DEFAULT_TIMER_SECONDS = 60
const DECK_SIZES = [5, 8, 12] as const
const DS_HOTKEYS = ['A', 'B', 'C', 'D'] as const

const getDifficultyTone = (difficulty: string): string => {
  switch (difficulty) {
    case 'Beginner':
    case 'Easy':
      return 'text-accent-green border-accent-green/35 bg-accent-green/10'
    case 'Medium':
      return 'text-accent-amber border-accent-amber/35 bg-accent-amber/10'
    case 'Hard':
      return 'text-accent-red border-accent-red/35 bg-accent-red/10'
    default:
      return 'text-foreground-muted border-line bg-surface-muted/60'
  }
}

export const PatternFlashDrill = ({
  nodes,
  initialPatternId = 'all',
  lifetimeStats,
  onRecordAttempt,
  onBackToRoadmap,
}: PatternFlashDrillProps): React.JSX.Element => {
  const [selectedScope, setSelectedScope] = useState<PatternNodeId | 'all'>(initialPatternId)
  const [deckSize, setDeckSize] = useState<number>(8)
  const [phase, setPhase] = useState<DrillPhase>('lobby')
  const [error, setError] = useState<string | null>(null)

  const [cards, setCards] = useState<readonly FlashDrillCard[]>([])
  const [timerSeconds, setTimerSeconds] = useState<number>(DEFAULT_TIMER_SECONDS)
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [timeLeft, setTimeLeft] = useState<number>(DEFAULT_TIMER_SECONDS)

  const [chosenPatternId, setChosenPatternId] = useState<PatternNodeId | null>(null)
  const [chosenDs, setChosenDs] = useState<string | null>(null)
  const [results, setResults] = useState<readonly SessionResultItem[]>([])

  const cardStartedAtRef = useRef<number>(Date.now())

  const drillTelemetry = useLightweightTelemetry({
    problemId: `flash-drill-${selectedScope}`,
    problemTitle: `Pattern Flash Drill (${selectedScope})`,
    category: 'patterns',
    difficulty: 'Medium',
    patternTag: selectedScope === 'all' ? 'Mixed Patterns' : selectedScope,
    problemType: 'flash_drill',
    mode: 'drill',
  })

  useEffect(() => {
    setSelectedScope(initialPatternId)
  }, [initialPatternId])

  const currentCard = cards[currentIndex] ?? null
  const latestResult =
    phase === 'revealed' && results.length > currentIndex ? results[currentIndex] : null

  const startSession = useCallback(
    async (scopeOverride?: PatternNodeId | 'all') => {
      const scope = scopeOverride ?? selectedScope
      setPhase('loading')
      setError(null)
      setResults([])
      setCurrentIndex(0)
      setChosenPatternId(null)
      setChosenDs(null)

      try {
        const deck = await fetchFlashDrillDeck({
          count: deckSize,
          patternId: scope,
        })
        if (deck.cards.length === 0) {
          setError('No drillable problems found for that pattern yet. Try Mixed FAANG mode.')
          setPhase('lobby')
          return
        }
        setCards(deck.cards)
        const duration = deck.timerSeconds || DEFAULT_TIMER_SECONDS
        setTimerSeconds(duration)
        setTimeLeft(duration)
        cardStartedAtRef.current = Date.now()
        setPhase('active')
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not load flash drill deck')
        setPhase('lobby')
      }
    },
    [deckSize, selectedScope],
  )

  const submitAnswer = useCallback(
    (timedOut: boolean) => {
      if (!currentCard || phase !== 'active') return

      const elapsedSeconds = timedOut
        ? timerSeconds
        : Math.min(
            timerSeconds,
            Math.max(1, Math.round((Date.now() - cardStartedAtRef.current) / 1000)),
          )

      const patternCorrect = chosenPatternId === currentCard.correctPatternId
      const dsCorrect = chosenDs === currentCard.correctDataStructure

      const item: SessionResultItem = {
        card: currentCard,
        selectedPatternId: chosenPatternId,
        selectedDataStructure: chosenDs,
        patternCorrect,
        dsCorrect,
        timedOut,
        elapsedSeconds,
      }

      setResults((prev) => [...prev, item])
      onRecordAttempt({
        patternId: currentCard.correctPatternId,
        patternCorrect,
        dsCorrect,
        elapsedSeconds,
      })
      const passPct = patternCorrect && dsCorrect ? 100 : patternCorrect || dsCorrect ? 50 : 0
      drillTelemetry.recordAttempt(patternCorrect && dsCorrect, passPct)
      setPhase('revealed')
    },
    [chosenDs, chosenPatternId, currentCard, drillTelemetry, onRecordAttempt, phase, timerSeconds],
  )

  const advanceToNext = useCallback(() => {
    if (currentIndex + 1 >= cards.length) {
      setPhase('summary')
      return
    }
    setCurrentIndex((i) => i + 1)
    setChosenPatternId(null)
    setChosenDs(null)
    setTimeLeft(timerSeconds)
    cardStartedAtRef.current = Date.now()
    setPhase('active')
  }, [cards.length, currentIndex, timerSeconds])

  // 60-second countdown timer
  useEffect(() => {
    if (phase !== 'active') return
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [phase, currentIndex])

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (phase === 'active' && timeLeft === 0) {
      submitAnswer(true)
    }
  }, [phase, submitAnswer, timeLeft])

  // Keyboard shortcuts during active & revealed states
  useEffect(() => {
    if (phase !== 'active' && phase !== 'revealed') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (phase === 'active' && currentCard) {
        const num = Number.parseInt(e.key, 10)
        if (num >= 1 && num <= currentCard.patternOptions.length) {
          setChosenPatternId(currentCard.patternOptions[num - 1]!.id)
          return
        }
        const upper = e.key.toUpperCase()
        const dsIdx = DS_HOTKEYS.indexOf(upper as (typeof DS_HOTKEYS)[number])
        if (dsIdx >= 0 && dsIdx < currentCard.dataStructureOptions.length) {
          setChosenDs(currentCard.dataStructureOptions[dsIdx]!)
          return
        }
        if (e.key === 'Enter' && chosenPatternId && chosenDs) {
          e.preventDefault()
          submitAnswer(false)
        }
      } else if (phase === 'revealed' && e.key === 'Enter') {
        e.preventDefault()
        advanceToNext()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [advanceToNext, chosenDs, chosenPatternId, currentCard, phase, submitAnswer])

  const sessionStats = useMemo(() => {
    const total = results.length
    if (total === 0) {
      return {
        total: 0,
        fullCorrect: 0,
        patternCorrect: 0,
        dsCorrect: 0,
        fullPct: 0,
        patternPct: 0,
        dsPct: 0,
        avgSeconds: 0,
      }
    }
    const fullCorrect = results.filter((r) => r.patternCorrect && r.dsCorrect).length
    const patternCorrect = results.filter((r) => r.patternCorrect).length
    const dsCorrect = results.filter((r) => r.dsCorrect).length
    const totalSeconds = results.reduce((sum, r) => sum + r.elapsedSeconds, 0)
    return {
      total,
      fullCorrect,
      patternCorrect,
      dsCorrect,
      fullPct: Math.round((fullCorrect / total) * 100),
      patternPct: Math.round((patternCorrect / total) * 100),
      dsPct: Math.round((dsCorrect / total) * 100),
      avgSeconds: Number((totalSeconds / total).toFixed(1)),
    }
  }, [results])

  const lifetimeFullPct =
    lifetimeStats.totalAttempts > 0
      ? Math.round((lifetimeStats.fullCorrect / lifetimeStats.totalAttempts) * 100)
      : null
  const lifetimePatternPct =
    lifetimeStats.totalAttempts > 0
      ? Math.round((lifetimeStats.patternCorrect / lifetimeStats.totalAttempts) * 100)
      : null
  const lifetimeAvgSec =
    lifetimeStats.totalAttempts > 0
      ? Number((lifetimeStats.totalElapsedSeconds / lifetimeStats.totalAttempts).toFixed(1))
      : null

  // ── LOBBY VIEW ─────────────────────────────────────────────────────────────
  if (phase === 'lobby' || phase === 'loading') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-accent-amber/35 bg-accent-amber/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] font-geist text-accent-amber">
              <Zap size={12} />
              60-Second Rapid Recognition
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              Spot the Pattern Flash Drill
            </h2>
            <p className="text-sm text-foreground-muted leading-relaxed max-w-2xl">
              No code editor. Read the interview prompt and constraints under a 60-second clock, lock in the right{' '}
              <span className="text-foreground font-medium">algorithmic pattern</span> and{' '}
              <span className="text-foreground font-medium">data structure</span>, and build first-3-minute FAANG intuition.
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-accent-red/40 bg-accent-red/10 px-4 py-3 text-xs text-accent-red flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Pattern Focus Picker */}
          <div className="flex flex-col gap-2.5">
            <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
              Drill Focus
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedScope('all')}
                className={[
                  'rounded-xl border min-h-11 sm:min-h-0 px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
                  selectedScope === 'all'
                    ? 'border-accent bg-accent/15 text-foreground shadow-glow-sm'
                    : 'border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground',
                ].join(' ')}
              >
                All Patterns (Mixed FAANG)
              </button>
              {nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedScope(node.id)}
                  className={[
                    'rounded-xl border min-h-11 sm:min-h-0 px-3 py-2 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                    selectedScope === node.id
                      ? 'border-accent bg-accent/15 text-foreground shadow-glow-sm'
                      : 'border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong hover:text-foreground',
                  ].join(' ')}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: node.accentColor }}
                  />
                  {node.shortTitle}
                </button>
              ))}
            </div>
          </div>

          {/* Deck Size Picker */}
          <div className="flex flex-col gap-2.5">
            <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
              Cards Per Session
            </span>
            <div className="flex items-center gap-2">
              {DECK_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setDeckSize(size)}
                  className={[
                    'rounded-xl border min-h-11 sm:min-h-0 px-4 py-2 text-xs font-geist font-bold transition-all cursor-pointer tnum',
                    deckSize === size
                      ? 'border-accent bg-accent/15 text-foreground'
                      : 'border-line bg-surface-muted/60 text-foreground-muted hover:border-line-strong',
                  ].join(' ')}
                >
                  {size} Cards
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={phase === 'loading'}
              onClick={() => void startSession()}
              className="inline-flex items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-sm font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer disabled:opacity-60 active-press"
            >
              <Play size={16} />
              {phase === 'loading' ? 'Preparing Flash Deck...' : 'Start 60-Second Drill'}
            </button>
            <button
              type="button"
              onClick={onBackToRoadmap}
              className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface-muted/60 px-4 py-3 text-xs font-semibold text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
            >
              Back to DAG Roadmap
            </button>
          </div>
        </div>

        {/* Lifetime Recognition Accuracy Card */}
        <aside className="glass-card rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
              <Target size={13} className="text-accent-green" />
              Recognition Accuracy
            </span>
            <span className="font-geist text-[10px] text-foreground-muted tnum">
              {lifetimeStats.totalAttempts} drilled
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-3">
              <div className="font-geist text-2xl font-bold text-accent-green tnum">
                {lifetimeFullPct !== null ? `${lifetimeFullPct}%` : '—'}
              </div>
              <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-0.5">
                Full Match
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-3">
              <div className="font-geist text-2xl font-bold text-accent tnum">
                {lifetimePatternPct !== null ? `${lifetimePatternPct}%` : '—'}
              </div>
              <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-0.5">
                Pattern Only
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-3">
              <div className="font-geist text-xl font-bold text-accent-amber tnum">
                {lifetimeStats.bestStreak}
              </div>
              <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-0.5">
                Best Streak
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-3">
              <div className="font-geist text-xl font-bold text-foreground tnum">
                {lifetimeAvgSec !== null ? `${lifetimeAvgSec}s` : '—'}
              </div>
              <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-0.5">
                Avg Speed
              </div>
            </div>
          </div>

          <div className="hidden sm:block rounded-2xl border border-line/70 bg-surface-muted/40 p-3 text-[11px] text-foreground-muted leading-relaxed">
            <span className="font-semibold text-foreground">Pro tip:</span> Use keys{' '}
            <kbd className="rounded border border-line-strong bg-surface-elevated px-1.5 py-0.5 font-geist text-[10px] text-foreground">
              1-4
            </kbd>{' '}
            for Pattern,{' '}
            <kbd className="rounded border border-line-strong bg-surface-elevated px-1.5 py-0.5 font-geist text-[10px] text-foreground">
              A-D
            </kbd>{' '}
            for Data Structure, and{' '}
            <kbd className="rounded border border-line-strong bg-surface-elevated px-1.5 py-0.5 font-geist text-[10px] text-foreground">
              Enter
            </kbd>{' '}
            to lock in.
          </div>
        </aside>
      </div>
    )
  }

  // ── SUMMARY SCORECARD VIEW ─────────────────────────────────────────────────
  if (phase === 'summary') {
    return (
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-accent-green/15 border border-accent-green/35 flex items-center justify-center text-accent-green">
              <Trophy size={24} />
            </div>
            <div>
              <span className="text-[10px] font-geist font-bold uppercase tracking-[0.2em] text-accent-green">
                Flash Drill Complete
              </span>
              <h2 className="font-display text-2xl font-bold text-foreground">
                Recognition Scorecard
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void startSession()}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              Drill Again
            </button>
            <button
              type="button"
              onClick={() => setPhase('lobby')}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface-muted/70 px-4 py-2.5 text-xs font-semibold text-foreground-muted hover:text-foreground transition-colors cursor-pointer"
            >
              Change Focus
            </button>
          </div>
        </div>

        {/* Score KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
            <div className="font-geist text-3xl font-bold text-accent-green tnum">
              {sessionStats.fullPct}%
            </div>
            <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-1">
              Full Match ({sessionStats.fullCorrect}/{sessionStats.total})
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
            <div className="font-geist text-3xl font-bold text-accent tnum">
              {sessionStats.patternPct}%
            </div>
            <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-1">
              Pattern Accuracy
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
            <div className="font-geist text-3xl font-bold text-accent-purple tnum">
              {sessionStats.dsPct}%
            </div>
            <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-1">
              Data Structure
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
            <div className="font-geist text-3xl font-bold text-accent-amber tnum">
              {sessionStats.avgSeconds}s
            </div>
            <div className="text-[10px] font-geist uppercase tracking-wider text-foreground-muted mt-1">
              Avg Decision Time
            </div>
          </div>
        </div>

        {/* Per-Card Review List */}
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
            Card-by-Card Breakdown
          </span>
          <div className="flex flex-col gap-2">
            {results.map((item) => {
              const perfect = item.patternCorrect && item.dsCorrect
              return (
                <div
                  key={item.card.problemId}
                  className="rounded-2xl border border-line bg-surface-muted/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {perfect ? (
                      <CheckCircle2 size={18} className="text-accent-green shrink-0" />
                    ) : (
                      <XCircle size={18} className="text-accent-red shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate">
                        {item.card.title}
                      </div>
                      <div className="text-[11px] text-foreground-muted font-geist">
                        Answer: <span className="text-foreground">{item.card.correctPatternLabel}</span> ·{' '}
                        <span className="text-accent">{item.card.correctDataStructure}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-geist text-xs text-foreground-muted tnum">
                      {item.timedOut ? 'Timed out' : `${item.elapsedSeconds}s`}
                    </span>
                    <Link
                      to={`/problem/${encodeURIComponent(item.card.problemId)}`}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-line min-h-11 sm:min-h-0 px-3 sm:px-2.5 py-1 text-[11px] font-semibold text-accent hover:border-accent/40 transition-colors"
                    >
                      Solve
                      <ExternalLink size={11} />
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

  // ── ACTIVE / REVEALED CARD VIEW ────────────────────────────────────────────
  if (!currentCard) return <></>

  const timerPct = Math.max(0, Math.min(100, (timeLeft / timerSeconds) * 100))
  const timerColor =
    timeLeft <= 10
      ? 'text-accent-red border-accent-red/45 bg-accent-red/12'
      : timeLeft <= 20
        ? 'text-accent-amber border-accent-amber/45 bg-accent-amber/12'
        : 'text-accent border-accent/35 bg-accent/10'
  const timerBarColor =
    timeLeft <= 10 ? '#fb5f78' : timeLeft <= 20 ? '#ffb347' : '#4f8dff'

  return (
    <div className="flex flex-col gap-5">
      {/* Top Status Bar */}
      <div className="glass-card rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-line bg-surface-muted px-2.5 py-1 font-geist text-xs font-bold text-foreground tnum">
            Card {currentIndex + 1} / {cards.length}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-foreground-muted font-geist tnum">
            <Flame size={13} className="text-accent-amber" />
            Session: {sessionStats.fullCorrect}/{sessionStats.total} exact
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-geist text-sm font-bold tnum ${timerColor} ${
              phase === 'active' && timeLeft <= 10 ? 'animate-pulse' : ''
            }`}
          >
            <Clock size={14} />
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:
            {String(timeLeft % 60).padStart(2, '0')}
          </div>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="inline-flex items-center justify-center min-h-11 sm:min-h-0 px-2.5 text-xs font-semibold text-foreground-muted hover:text-foreground transition-colors cursor-pointer"
          >
            Exit
          </button>
        </div>

        {/* Countdown Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-white/8 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700 ease-linear"
            style={{ width: `${timerPct}%`, backgroundColor: timerBarColor }}
          />
        </div>
      </div>

      {/* Problem Prompt Card (NO CODE EDITOR) */}
      <div className="glass-card rounded-3xl p-5 sm:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg border px-2 py-0.5 text-[10px] font-geist font-bold uppercase ${getDifficultyTone(currentCard.difficulty)}`}
            >
              {currentCard.difficulty}
            </span>
            {currentCard.companies.slice(0, 4).map((company) => (
              <span
                key={company}
                className="rounded-lg border border-line bg-surface-muted/70 px-2 py-0.5 text-[10px] font-geist uppercase tracking-wider text-foreground-muted"
              >
                {company}
              </span>
            ))}
          </div>
          <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
            Read & Identify · No Editor
          </span>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="font-display text-xl sm:text-2xl font-bold text-foreground">
            {currentCard.title}
          </h3>
          <p className="text-sm sm:text-[15px] text-foreground/90 leading-relaxed whitespace-pre-line">
            {currentCard.description}
          </p>
        </div>

        {/* Non-Spoiler Constraints & Example Shape */}
        <div className="rounded-2xl border border-line bg-surface-muted/60 p-4 flex flex-col gap-2">
          <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
            Constraints & Signals
          </span>
          <ul className="flex flex-col gap-1.5">
            {currentCard.constraints.map((line, i) => (
              <li
                key={i}
                className="font-geist text-xs text-foreground/85 break-words"
              >
                • {line}
              </li>
            ))}
          </ul>
        </div>

        {/* Dual Pickers: Pattern + Data Structure */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
          {/* Picker 1: Algorithmic Pattern */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted">
                <Layers size={13} className="text-accent" />
                1. Pick Algorithmic Pattern
              </span>
              <span className="hidden sm:inline text-[10px] font-geist text-foreground-muted/70">Keys 1–4</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {currentCard.patternOptions.map((opt, idx) => {
                const isSelected = chosenPatternId === opt.id
                const isCorrect = opt.id === currentCard.correctPatternId
                let optionClass =
                  'border-line bg-surface-muted/60 text-foreground hover:border-line-strong'

                if (phase === 'revealed') {
                  if (isCorrect) {
                    optionClass =
                      'border-accent-green bg-accent-green/15 text-foreground shadow-green-glow'
                  } else if (isSelected && !isCorrect) {
                    optionClass = 'border-accent-red bg-accent-red/15 text-accent-red'
                  } else {
                    optionClass = 'border-line/60 bg-surface-muted/30 text-foreground-muted/60'
                  }
                } else if (isSelected) {
                  optionClass = 'border-accent bg-accent/18 text-foreground shadow-glow-sm'
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={phase === 'revealed'}
                    onClick={() => setChosenPatternId(opt.id)}
                    className={`rounded-xl border min-h-11 px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${optionClass}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="hidden sm:flex w-5 h-5 rounded-md border border-current/25 bg-surface/60 items-center justify-center font-geist text-[10px] font-bold shrink-0">
                        {idx + 1}
                      </span>
                      <span className="whitespace-normal text-left leading-snug">{opt.label}</span>
                    </span>
                    {phase === 'revealed' && isCorrect && (
                      <CheckCircle2 size={15} className="text-accent-green shrink-0" />
                    )}
                    {phase === 'revealed' && isSelected && !isCorrect && (
                      <XCircle size={15} className="text-accent-red shrink-0" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Picker 2: Data Structure */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-geist font-bold uppercase tracking-[0.16em] text-foreground-muted">
                <Cpu size={13} className="text-accent-purple" />
                2. Pick Core Data Structure
              </span>
              <span className="hidden sm:inline text-[10px] font-geist text-foreground-muted/70">Keys A–D</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {currentCard.dataStructureOptions.map((ds, idx) => {
                const isSelected = chosenDs === ds
                const isCorrect = ds === currentCard.correctDataStructure
                let optionClass =
                  'border-line bg-surface-muted/60 text-foreground hover:border-line-strong'

                if (phase === 'revealed') {
                  if (isCorrect) {
                    optionClass =
                      'border-accent-green bg-accent-green/15 text-foreground shadow-green-glow'
                  } else if (isSelected && !isCorrect) {
                    optionClass = 'border-accent-red bg-accent-red/15 text-accent-red'
                  } else {
                    optionClass = 'border-line/60 bg-surface-muted/30 text-foreground-muted/60'
                  }
                } else if (isSelected) {
                  optionClass =
                    'border-accent-purple bg-accent-purple/18 text-foreground'
                }

                return (
                  <button
                    key={ds}
                    type="button"
                    disabled={phase === 'revealed'}
                    onClick={() => setChosenDs(ds)}
                    className={`rounded-xl border min-h-11 px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${optionClass}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="hidden sm:flex w-5 h-5 rounded-md border border-current/25 bg-surface/60 items-center justify-center font-geist text-[10px] font-bold shrink-0">
                        {DS_HOTKEYS[idx]}
                      </span>
                      <span className="whitespace-normal text-left leading-snug">{ds}</span>
                    </span>
                    {phase === 'revealed' && isCorrect && (
                      <CheckCircle2 size={15} className="text-accent-green shrink-0" />
                    )}
                    {phase === 'revealed' && isSelected && !isCorrect && (
                      <XCircle size={15} className="text-accent-red shrink-0" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Action Button or Immediate Reveal Explanation */}
        {phase === 'active' ? (
          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              disabled={!chosenPatternId || !chosenDs}
              onClick={() => submitAnswer(false)}
              className="inline-flex items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-sm font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active-press"
            >
              Lock In Recognition
              <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          latestResult && (
            <div
              className={[
                'rounded-2xl border p-5 flex flex-col gap-3.5',
                latestResult.patternCorrect && latestResult.dsCorrect
                  ? 'border-accent-green/40 bg-accent-green/8'
                  : latestResult.patternCorrect || latestResult.dsCorrect
                    ? 'border-accent-amber/40 bg-accent-amber/8'
                    : 'border-accent-red/40 bg-accent-red/8',
              ].join(' ')}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {latestResult.patternCorrect && latestResult.dsCorrect ? (
                    <Sparkles size={17} className="text-accent-green" />
                  ) : (
                    <AlertTriangle
                      size={17}
                      className={
                        latestResult.patternCorrect || latestResult.dsCorrect
                          ? 'text-accent-amber'
                          : 'text-accent-red'
                      }
                    />
                  )}
                  <span className="font-display text-base font-bold text-foreground">
                    {latestResult.timedOut
                      ? "Time's Up!"
                      : latestResult.patternCorrect && latestResult.dsCorrect
                        ? `Spot-On Recognition in ${latestResult.elapsedSeconds}s!`
                        : latestResult.patternCorrect
                          ? 'Right Pattern — Check the Data Structure'
                          : latestResult.dsCorrect
                            ? 'Right Data Structure — Check the Pattern'
                            : 'Missed — Review the Pattern Signal'}
                  </span>
                </div>

                <div className="flex items-center gap-2 font-geist text-[11px]">
                  {currentCard.optimalTimeComplexity && (
                    <span className="rounded-md border border-line bg-surface/80 px-2 py-0.5 text-foreground">
                      Time: {currentCard.optimalTimeComplexity}
                    </span>
                  )}
                  {currentCard.optimalSpaceComplexity && (
                    <span className="rounded-md border border-line bg-surface/80 px-2 py-0.5 text-foreground">
                      Space: {currentCard.optimalSpaceComplexity}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
                  Why {currentCard.correctPatternLabel} ({currentCard.correctDataStructure}) Applies
                </span>
                <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                  {currentCard.explanation}
                </p>
              </div>

              {currentCard.steps.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-geist font-bold uppercase tracking-[0.18em] text-foreground-muted">
                    Execution Blueprint
                  </span>
                  <ul className="flex flex-col gap-1">
                    {currentCard.steps.slice(0, 3).map((step, i) => (
                      <li key={i} className="text-xs text-foreground-muted">
                        {i + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Link
                  to={`/problem/${encodeURIComponent(currentCard.problemId)}`}
                  className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-0 px-1 text-xs font-semibold text-accent hover:underline"
                >
                  Solve Full Problem
                  <ExternalLink size={12} />
                </Link>
                <button
                  type="button"
                  onClick={advanceToNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent min-h-11 sm:min-h-0 px-5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer active-press"
                >
                  {currentIndex + 1 >= cards.length ? 'View Scorecard' : 'Next Card'}
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  )
}
