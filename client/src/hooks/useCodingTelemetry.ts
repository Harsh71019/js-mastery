import { useEffect, useRef, useCallback, useState } from 'react'
import type { Problem } from '@/types/problem'
import type { ExecutionResult } from '@/runner/executor'
import { createTelemetryUuid, extractJsIdioms } from '@/utils/telemetryHelpers'
import {
  drainTelemetryRetryQueue,
  enqueueTelemetryRetry,
  removeTelemetryRetry,
} from '@/utils/telemetryQueue'

const IDLE_THRESHOLD_MS = 60_000
const STALL_THRESHOLD_MS = 25_000
const FLUSH_INTERVAL_MS = 20_000

export const extractErrorType = (execution: ExecutionResult): string | undefined => {
  if (execution.verdict === 'Accepted') return undefined
  if (execution.verdict === 'Time Limit Exceeded') return 'TimeLimitExceeded'
  if (execution.verdict === 'Memory Limit Exceeded') return 'MemoryLimitExceeded'

  const firstError = execution.results.find((r) => r.error)?.error
  if (firstError) {
    const match = firstError.match(/\b(TypeError|ReferenceError|SyntaxError|RangeError|URIError|EvalError|AggregateError)\b/)
    if (match?.[1]) return match[1]
    if (/not defined/i.test(firstError)) return 'ReferenceError'
    if (/unexpected token|invalid or unexpected/i.test(firstError)) return 'SyntaxError'
    if (/maximum call stack/i.test(firstError)) return 'StackOverflow'
    if (/cannot read propert|is not a function|is not iterable/i.test(firstError)) return 'TypeError'
    return execution.verdict === 'Compile Error' ? 'CompileError' : 'RuntimeError'
  }

  return 'WrongAnswer'
}

export interface CodingTelemetryState {
  readonly sessionId: string
  readonly activeSeconds: number
  readonly attemptSeconds: number
  readonly recordCodeChange: (prevCode: string, nextCode: string) => void
  readonly recordTabChange: (tab: string) => void
  readonly recordSkeletonHint: () => void
  readonly recordProgressiveHintReveal: (payload: {
    level: 1 | 2 | 3 | 4 | 5
    firstHintLevel: 1 | 2 | 3 | 4 | 5
    firstHintAt: string
    revealedLevels: readonly (1 | 2 | 3 | 4 | 5)[]
    independentAttemptSealedAt: string | null
    solutionUnlockReason: 'submitted' | 'gave_up' | 'solved' | null
  }) => void
  readonly recordExplicitGiveUp: () => void
  readonly recordMentorOpen: () => void
  readonly recordReset: () => void
  readonly resetAttemptTimer: () => void
  readonly recordFormat: () => void
  readonly recordCopy: () => void
  readonly recordCustomCaseAdded: () => void
  readonly recordExecution: (action: 'run' | 'submit', execution: ExecutionResult, code: string) => void
  readonly recordReflection: (reflection: {
    confidence?: 'shaky' | 'solid' | 'mastered'
    perceivedDifficulty?: 'easy' | 'fair' | 'hard'
    approach?: 'optimal' | 'brute-force' | 'needed-hint'
  }) => void
  readonly recordComplexity: (complexity: {
    selectedTimeComplexity: string
    selectedSpaceComplexity: string
    timeComplexityCorrect: boolean
    spaceComplexityCorrect: boolean
    complexityCorrect: boolean
  }) => void
  readonly recordFollowUpUnlocked: () => void
  readonly recordFollowUpExecution: (passed: boolean) => void
  readonly recordOutsideHelpDeclaration: (noOutsideHelp: boolean, sources?: readonly string[]) => void
  readonly recordPaste: (charCount: number) => void
  readonly recordContractAcknowledged: () => void
  readonly recordAutocompleteSetting: (enabled: boolean) => void
  readonly switchToAssistedPractice: (nextMode: 'practice' | 'learn') => string
  readonly recordExecutionAuthority: (
    authority: 'server_verified' | 'client_sandbox' | 'mock_session' | 'self_reported' | 'unknown',
  ) => void
  readonly pasteCount: number
  readonly pasteCharsTotal: number
  readonly declaredNoOutsideHelp: boolean | null
  readonly declaredExternalHelp: { declared: boolean | null; sources: string[]; declaredAt?: string }
  readonly preservedAttemptSessionId: string | null
  readonly autocompleteEnabled: boolean | null
  readonly getSnapshotForSubmission: () => {
    sessionId: string
    variantId: string
    practiceMode: 'learn' | 'practice' | 'independent' | 'real_world' | 'recall'
    autocompleteEnabled: boolean | null
    pasteCount: number
    pasteCharsTotal: number
    declaredNoOutsideHelp: boolean | null
    solveDurationMs: number
    usedHint: boolean
    viewedSolution: boolean
    usedMentor: boolean
    outcomeAuthority: 'server_verified' | 'client_sandbox' | 'mock_session' | 'self_reported' | 'unknown'
    declaredExternalHelp: { declared: boolean | null; sources: string[]; declaredAt?: string }
    helpTimeline: Array<{
      eventKey: string
      type:
        | 'hint'
        | 'skeleton_hint'
        | 'thinking_tab'
        | 'simulation_tab'
        | 'notes'
        | 'solution_peek'
        | 'mentor'
        | 'docs'
        | 'ai_assistant'
        | 'external_help_declared'
        | 'mode_switch_assisted'
      helpLevel: 'none' | 'docs' | 'hint' | 'solution' | 'ai' | 'unknown'
      occurredAt: string
      elapsedMs: number
      beforeFirstPass: boolean
      detail?: string
    }>
  }
  readonly flush: (isFinal?: boolean) => void
}

type HelpEventEntry = ReturnType<CodingTelemetryState['getSnapshotForSubmission']>['helpTimeline'][number]
type ModeTransitionEntry = {
  eventKey: string
  fromMode: string
  toMode: string
  occurredAt: string
  elapsedMs: number
  preservedAttemptSessionId?: string
  reason?: string
}
type LifecycleEventEntry = {
  eventKey: string
  type: 'pause' | 'resume' | 'tab_hidden' | 'tab_visible' | 'tab_close'
  occurredAt: string
  activeMsSnapshot: number
}

export const useCodingTelemetry = (
  problem: Problem,
  mode: 'learn' | 'practice' | 'independent' | 'real_world' | 'recall',
  initialCode: string,
  variantId = 'primary',
): CodingTelemetryState => {
  const sessionIdRef = useRef<string>(createTelemetryUuid())
  const initialModeRef = useRef<string>(mode)
  const preservedAttemptSessionIdRef = useRef<string | null>(null)
  const modeContractAcknowledgedAtRef = useRef<string | null>(null)
  const autocompleteEnabledRef = useRef<boolean | null>(null)
  const startedAtMsRef = useRef<number>(Date.now())
  const startedAtIsoRef = useRef<string>(new Date(startedAtMsRef.current).toISOString())
  const lastActivityMsRef = useRef<number>(Date.now())
  const lastCodeActivityMsRef = useRef<number>(Date.now())
  const lastFailedErrorRef = useRef<{ errorType: string; atMs: number } | null>(null)
  const activeDurationMsRef = useRef<number>(0)
  const attemptStartedAtMsRef = useRef<number>(Date.now())
  const attemptActiveMsRef = useRef<number>(0)
  const attemptPausedAfterAcceptRef = useRef<boolean>(false)
  const [activeSeconds, setActiveSeconds] = useState(0)
  const [attemptSeconds, setAttemptSeconds] = useState(0)
  const [, setMetaVersion] = useState(0)
  const bumpMeta = useCallback(() => setMetaVersion((v) => v + 1), [])

  const currentTabRef = useRef<string>('description')
  const tabEnteredAtRef = useRef<number>(Date.now())

  const metricsRef = useRef({
    firstKeystrokeMs: null as number | null,
    timeToFirstRunMs: null as number | null,
    timeToFirstPassMs: null as number | null,
    keystrokeCount: 0,
    charsTyped: 0,
    charsDeleted: 0,
    undoCount: 0,
    pasteCount: 0,
    pasteCharsTotal: 0,
    resetCount: 0,
    formatCount: 0,
    copyCount: 0,
    finalCodeLines: initialCode.split('\n').length,
    finalCodeChars: initialCode.length,
    peakCodeChars: initialCode.length,
    longestPauseMs: 0,
    stallCount: 0,
    viewedThinking: false,
    viewedThinkingBeforeSolve: false,
    thinkingTimeMs: 0,
    viewedSimulation: false,
    viewedSimulationBeforeSolve: false,
    simulationTimeMs: 0,
    viewedSolution: false,
    solutionTimeMs: 0,
    viewedSolutionBeforeSolve: false,
    firstHintAtMs: null as number | null,
    firstHintLevel: null as (1 | 2 | 3 | 4 | 5) | null,
    firstHintAt: null as string | null,
    revealedHintLevels: [] as Array<1 | 2 | 3 | 4 | 5>,
    gaveUpAt: null as string | null,
    solutionUnlockReason: null as ('submitted' | 'gave_up' | 'solved') | null,
    independentAttemptSealedAt: null as string | null,
    solutionPeekAtMs: null as number | null,
    openedSkeletonHint: false,
    openedSkeletonHintBeforeSolve: false,
    openedMentorCount: 0,
    openedMentorBeforeSolve: false,
    openedNotes: false,
    openedNotesBeforeSolve: false,
    executionAuthority: 'client_sandbox' as
      | 'server_verified'
      | 'client_sandbox'
      | 'mock_session'
      | 'self_reported'
      | 'unknown',
    declaredNoOutsideHelp: null as boolean | null,
    declaredExternalHelp: { declared: null as boolean | null, sources: [] as string[] } as {
      declared: boolean | null
      sources: string[]
      declaredAt?: string
    },
    qualifyingVerdict: null as string | null,
    clientRevision: 0,
    firstRun: null as null | {
      eventKey: string
      recordedAt: string
      elapsedMs: number
      verdict: string
      passedTests?: number
      totalTests?: number
      outcomeAuthority:
        | 'server_verified'
        | 'client_sandbox'
        | 'mock_session'
        | 'self_reported'
        | 'unknown'
    },
    firstPass: null as null | {
      eventKey: string
      recordedAt: string
      elapsedMs: number
      outcomeAuthority:
        | 'server_verified'
        | 'client_sandbox'
        | 'mock_session'
        | 'self_reported'
        | 'unknown'
      wasAssisted: boolean
      helpLevelAtPass: 'none' | 'docs' | 'hint' | 'solution' | 'ai' | 'unknown'
      independenceStatusAtPass:
        | 'independent'
        | 'assisted'
        | 'ineligible_mode'
        | 'unverified'
        | 'not_passed'
        | 'unknown'
    },
    helpTimeline: [] as HelpEventEntry[],
    modeTransitions: [] as ModeTransitionEntry[],
    lifecycleEvents: [] as LifecycleEventEntry[],
    processedEventKeys: [] as string[],
    eventSeq: 0,
    customTestCasesAdded: 0,
    tabSwitchCount: 0,
    runCount: 0,
    submitCount: 0,
    runsPassedCount: 0,
    runsFailedCount: 0,
    verdicts: [] as string[],
    errorTypes: [] as string[],
    runPassCurve: [] as number[],
    errorRecoveryMsList: [] as number[],
    jsIdioms: [] as string[],
    bestRuntimeMs: null as number | null,
    bestMemoryMb: null as number | null,
    solved: false,
    solvedIndependently: false,
    confidence: undefined as 'shaky' | 'solid' | 'mastered' | undefined,
    perceivedDifficulty: undefined as 'easy' | 'fair' | 'hard' | undefined,
    approach: undefined as 'optimal' | 'brute-force' | 'needed-hint' | undefined,
    selectedTimeComplexity: undefined as string | undefined,
    selectedSpaceComplexity: undefined as string | undefined,
    timeComplexityCorrect: undefined as boolean | undefined,
    spaceComplexityCorrect: undefined as boolean | undefined,
    complexityCorrect: undefined as boolean | undefined,
    followUpUnlocked: false,
    followUpAttempts: 0,
    followUpPassedCount: 0,
    followUpSolved: false,
  })

  const dirtyRef = useRef(false)
  const problemRef = useRef(problem)
  problemRef.current = problem

  const accumulateCurrentTabTime = useCallback(() => {
    const now = Date.now()
    const elapsed = Math.max(0, now - tabEnteredAtRef.current)
    tabEnteredAtRef.current = now
    const tab = currentTabRef.current
    if (tab === 'thinking') metricsRef.current.thinkingTimeMs += elapsed
    else if (tab === 'simulation') metricsRef.current.simulationTimeMs += elapsed
    else if (tab === 'solution') metricsRef.current.solutionTimeMs += elapsed
  }, [])

  const pushHelpEvent = useCallback(
    (
      type: HelpEventEntry['type'],
      helpLevel: HelpEventEntry['helpLevel'],
      detail?: string,
    ) => {
      const m = metricsRef.current
      const now = Date.now()
      const elapsedMs = Math.max(0, now - startedAtMsRef.current)
      const seq = ++m.eventSeq
      const eventKey = `${sessionIdRef.current}:help:${type}:${seq}`
      if (!m.processedEventKeys.includes(eventKey)) {
        m.processedEventKeys.push(eventKey)
      }
      m.helpTimeline.push({
        eventKey,
        type,
        helpLevel,
        occurredAt: new Date(now).toISOString(),
        elapsedMs,
        beforeFirstPass: m.firstPass === null && !m.solved,
        ...(detail ? { detail } : {}),
      })
    },
    [],
  )

  const pushLifecycleEvent = useCallback((type: LifecycleEventEntry['type']) => {
    const m = metricsRef.current
    const now = Date.now()
    const seq = ++m.eventSeq
    const eventKey = `${sessionIdRef.current}:life:${type}:${seq}`
    if (!m.processedEventKeys.includes(eventKey)) {
      m.processedEventKeys.push(eventKey)
    }
    m.lifecycleEvents.push({
      eventKey,
      type,
      occurredAt: new Date(now).toISOString(),
      activeMsSnapshot: activeDurationMsRef.current,
    })
  }, [])

  const buildPayload = useCallback(
    (isFinal: boolean) => {
      accumulateCurrentTabTime()
      const now = Date.now()
      const m = metricsRef.current
      const p = problemRef.current
      return {
        problemId: p.id,
        problemTitle: p.title,
        category: p.category,
        difficulty: p.difficulty,
        patternTag: p.patternTag,
        problemType: p.type === 'debug' ? 'debug' : 'coding',
        mode,
        initialMode: initialModeRef.current,
        ...(preservedAttemptSessionIdRef.current
          ? { preservedAttemptSessionId: preservedAttemptSessionIdRef.current }
          : {}),
        ...(modeContractAcknowledgedAtRef.current
          ? { modeContractAcknowledgedAt: modeContractAcknowledgedAtRef.current }
          : {}),
        autocompleteEnabled: autocompleteEnabledRef.current,
        modeTransitions: m.modeTransitions.slice(-50),
        variantId,
        executionAuthority: m.executionAuthority,
        outcomeAuthority: m.executionAuthority,
        declaredNoOutsideHelp: m.declaredNoOutsideHelp,
        declaredExternalHelp: m.declaredExternalHelp,
        qualifyingVerdict: m.qualifyingVerdict,
        clientRevision: ++m.clientRevision,
        ...(m.firstRun ? { firstRun: m.firstRun } : {}),
        ...(m.firstPass ? { firstPass: m.firstPass } : {}),
        helpTimeline: m.helpTimeline.slice(-200),
        lifecycleEvents: m.lifecycleEvents.slice(-200),
        processedEventKeys: m.processedEventKeys.slice(-500),
        startedAt: startedAtIsoRef.current,
        endedAt: new Date(now).toISOString(),
        activeDurationMs: activeDurationMsRef.current,
        totalDurationMs: Math.max(activeDurationMsRef.current, now - startedAtMsRef.current),
        firstKeystrokeMs: m.firstKeystrokeMs,
        timeToFirstRunMs: m.timeToFirstRunMs,
        timeToFirstPassMs: m.timeToFirstPassMs,
        keystrokeCount: m.keystrokeCount,
        charsTyped: m.charsTyped,
        charsDeleted: m.charsDeleted,
        undoCount: m.undoCount,
        pasteCount: m.pasteCount,
        pasteCharsTotal: m.pasteCharsTotal,
        resetCount: m.resetCount,
        formatCount: m.formatCount,
        copyCount: m.copyCount,
        finalCodeLines: m.finalCodeLines,
        finalCodeChars: m.finalCodeChars,
        peakCodeChars: m.peakCodeChars,
        longestPauseMs: m.longestPauseMs,
        stallCount: m.stallCount,
        viewedThinking: m.viewedThinking,
        viewedThinkingBeforeSolve: m.viewedThinkingBeforeSolve,
        thinkingTimeMs: m.thinkingTimeMs,
        viewedSimulation: m.viewedSimulation,
        viewedSimulationBeforeSolve: m.viewedSimulationBeforeSolve,
        simulationTimeMs: m.simulationTimeMs,
        viewedSolution: m.viewedSolution,
        solutionTimeMs: m.solutionTimeMs,
        viewedSolutionBeforeSolve: m.viewedSolutionBeforeSolve,
        firstHintAtMs: m.firstHintAtMs,
        ...(m.firstHintLevel !== null ? { firstHintLevel: m.firstHintLevel } : {}),
        ...(m.firstHintAt !== null ? { firstHintAt: m.firstHintAt } : {}),
        ...(m.revealedHintLevels.length > 0 ? { revealedHintLevels: m.revealedHintLevels } : {}),
        ...(m.gaveUpAt !== null ? { gaveUpAt: m.gaveUpAt } : {}),
        ...(m.solutionUnlockReason !== null ? { solutionUnlockReason: m.solutionUnlockReason } : {}),
        ...(m.independentAttemptSealedAt !== null ? { independentAttemptSealedAt: m.independentAttemptSealedAt } : {}),
        solutionPeekAtMs: m.solutionPeekAtMs,
        openedSkeletonHint: m.openedSkeletonHint,
        openedSkeletonHintBeforeSolve: m.openedSkeletonHintBeforeSolve,
        openedMentorCount: m.openedMentorCount,
        openedMentorBeforeSolve: m.openedMentorBeforeSolve,
        openedNotes: m.openedNotes,
        openedNotesBeforeSolve: m.openedNotesBeforeSolve,
        customTestCasesAdded: m.customTestCasesAdded,
        tabSwitchCount: m.tabSwitchCount,
        runCount: m.runCount,
        submitCount: m.submitCount,
        runsPassedCount: m.runsPassedCount,
        runsFailedCount: m.runsFailedCount,
        verdicts: m.verdicts.slice(-100),
        errorTypes: m.errorTypes.slice(-100),
        runPassCurve: m.runPassCurve.slice(-100),
        errorRecoveryMsList: m.errorRecoveryMsList.slice(-50),
        jsIdioms: m.jsIdioms.slice(0, 30),
        bestRuntimeMs: m.bestRuntimeMs,
        bestMemoryMb: m.bestMemoryMb,
        solved: m.solved,
        solvedIndependently: m.solvedIndependently,
        isFinal,
        ...(m.confidence ? { confidence: m.confidence } : {}),
        ...(m.perceivedDifficulty ? { perceivedDifficulty: m.perceivedDifficulty } : {}),
        ...(m.approach ? { approach: m.approach } : {}),
        ...(m.selectedTimeComplexity ? { selectedTimeComplexity: m.selectedTimeComplexity } : {}),
        ...(m.selectedSpaceComplexity ? { selectedSpaceComplexity: m.selectedSpaceComplexity } : {}),
        ...(m.timeComplexityCorrect !== undefined ? { timeComplexityCorrect: m.timeComplexityCorrect } : {}),
        ...(m.spaceComplexityCorrect !== undefined ? { spaceComplexityCorrect: m.spaceComplexityCorrect } : {}),
        ...(m.complexityCorrect !== undefined ? { complexityCorrect: m.complexityCorrect } : {}),
        followUpUnlocked: m.followUpUnlocked,
        followUpAttempts: m.followUpAttempts,
        followUpPassedCount: m.followUpPassedCount,
        followUpSolved: m.followUpSolved,
      }
    },
    [accumulateCurrentTabTime, mode, variantId],
  )

  const flush = useCallback(
    (isFinal = false) => {
      const m = metricsRef.current
      // Skip noise sessions with < 3 seconds and zero interactions
      const hasActivity =
        activeDurationMsRef.current >= 3000 ||
        m.keystrokeCount > 0 ||
        m.runCount > 0 ||
        m.submitCount > 0
      if (!hasActivity) return
      if (!dirtyRef.current && !isFinal) return
      dirtyRef.current = false

      const url = `/api/telemetry/sessions/${sessionIdRef.current}`
      const built = buildPayload(isFinal)
      const revision = built.clientRevision
      const payload = JSON.stringify(built)

      if (isFinal && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' })
        if (navigator.sendBeacon(url, blob)) return
      }

      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: payload.length < 60_000,
      })
        .then((res) => {
          if (res.ok) {
            removeTelemetryRetry(sessionIdRef.current, revision)
            void drainTelemetryRetryQueue()
          } else if (res.status >= 500) {
            enqueueTelemetryRetry(sessionIdRef.current, url, payload, revision)
            dirtyRef.current = true
          }
        })
        .catch(() => {
          enqueueTelemetryRetry(sessionIdRef.current, url, payload, revision)
          dirtyRef.current = true
        })
    },
    [buildPayload],
  )

  // Track active seconds (1s tick) + visibility / tab switches + periodic flush + pagehide
  useEffect(() => {
    const touchActivity = () => {
      lastActivityMsRef.current = Date.now()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      touchActivity()
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        metricsRef.current.undoCount += 1
        dirtyRef.current = true
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        metricsRef.current.tabSwitchCount += 1
        pushLifecycleEvent('tab_hidden')
        pushLifecycleEvent('pause')
        dirtyRef.current = true
        flush(false)
      } else {
        touchActivity()
        lastCodeActivityMsRef.current = Date.now()
        tabEnteredAtRef.current = Date.now()
        pushLifecycleEvent('tab_visible')
        pushLifecycleEvent('resume')
      }
    }

    const onPageHide = () => {
      pushLifecycleEvent('tab_close')
      flush(true)
    }

    const onOnline = () => {
      void drainTelemetryRetryQueue()
    }

    void drainTelemetryRetryQueue()

    const tickTimer = window.setInterval(() => {
      const now = Date.now()
      if (!document.hidden && now - lastActivityMsRef.current < IDLE_THRESHOLD_MS) {
        activeDurationMsRef.current += 1000
        setActiveSeconds(Math.floor(activeDurationMsRef.current / 1000))
        if (!attemptPausedAfterAcceptRef.current) {
          attemptActiveMsRef.current += 1000
          setAttemptSeconds(Math.floor(attemptActiveMsRef.current / 1000))
        }
        dirtyRef.current = true
      }
    }, 1000)

    const flushTimer = window.setInterval(() => {
      flush(false)
    }, FLUSH_INTERVAL_MS)

    window.addEventListener('keydown', onKeyDown, { passive: true })
    window.addEventListener('pointerdown', touchActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('online', onOnline)

    return () => {
      window.clearInterval(tickTimer)
      window.clearInterval(flushTimer)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', touchActivity)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('online', onOnline)
      flush(true)
    }
  }, [flush, pushLifecycleEvent])

  const resetAttemptTimer = useCallback(() => {
    attemptActiveMsRef.current = 0
    attemptStartedAtMsRef.current = Date.now()
    attemptPausedAfterAcceptRef.current = false
    setAttemptSeconds(0)
  }, [])

  const recordCodeChange = useCallback((prevCode: string, nextCode: string) => {
    const now = Date.now()
    lastActivityMsRef.current = now

    const m = metricsRef.current
    if (m.firstKeystrokeMs !== null && !document.hidden) {
      const gap = now - lastCodeActivityMsRef.current
      if (gap < IDLE_THRESHOLD_MS) {
        if (gap > m.longestPauseMs) m.longestPauseMs = gap
        if (gap >= STALL_THRESHOLD_MS) m.stallCount += 1
      }
    }
    lastCodeActivityMsRef.current = now

    if (attemptPausedAfterAcceptRef.current && nextCode !== prevCode) {
      attemptActiveMsRef.current = 0
      attemptStartedAtMsRef.current = now
      attemptPausedAfterAcceptRef.current = false
      setAttemptSeconds(0)
    }
    const delta = nextCode.length - prevCode.length

    if (m.firstKeystrokeMs === null && nextCode !== prevCode) {
      m.firstKeystrokeMs = Math.max(0, now - startedAtMsRef.current)
    }

    // Heuristic: single change adding >= 20 chars when explicit editor paste didn't already capture it
    if (delta >= 20) {
      m.pasteCount += 1
      m.pasteCharsTotal += delta
      bumpMeta()
    } else if (delta > 0) {
      m.charsTyped += delta
      m.keystrokeCount += delta
    } else if (delta < 0) {
      const deleted = Math.abs(delta)
      m.charsDeleted += deleted
      m.keystrokeCount += deleted
    }

    m.finalCodeChars = nextCode.length
    m.finalCodeLines = nextCode.split('\n').length
    if (nextCode.length > m.peakCodeChars) m.peakCodeChars = nextCode.length
    dirtyRef.current = true
  }, [bumpMeta])

  const recordTabChange = useCallback(
    (tab: string) => {
      const now = Date.now()
      lastActivityMsRef.current = now
      accumulateCurrentTabTime()
      currentTabRef.current = tab
      const m = metricsRef.current
      const elapsed = Math.max(0, now - startedAtMsRef.current)
      if (tab === 'thinking') {
        m.viewedThinking = true
        pushHelpEvent('thinking_tab', 'hint')
        if (!m.solved) {
          m.viewedThinkingBeforeSolve = true
          if (m.firstHintAtMs === null) m.firstHintAtMs = elapsed
        }
      } else if (tab === 'simulation') {
        m.viewedSimulation = true
        pushHelpEvent('simulation_tab', 'hint')
        if (!m.solved) {
          m.viewedSimulationBeforeSolve = true
        }
      } else if (tab === 'notes') {
        m.openedNotes = true
        pushHelpEvent('notes', 'docs')
        if (!m.solved) {
          m.openedNotesBeforeSolve = true
        }
      } else if (tab === 'solution') {
        m.viewedSolution = true
        pushHelpEvent('solution_peek', 'solution')
        if (!m.solved) {
          m.viewedSolutionBeforeSolve = true
          if (m.solutionPeekAtMs === null) m.solutionPeekAtMs = elapsed
        }
      }
      dirtyRef.current = true
    },
    [accumulateCurrentTabTime, pushHelpEvent],
  )

  const recordSkeletonHint = useCallback(() => {
    const now = Date.now()
    lastActivityMsRef.current = now
    const m = metricsRef.current
    m.openedSkeletonHint = true
    pushHelpEvent('skeleton_hint', 'hint')
    if (!m.solved) {
      m.openedSkeletonHintBeforeSolve = true
      if (m.firstHintAtMs === null) {
        m.firstHintAtMs = Math.max(0, now - startedAtMsRef.current)
      }
    }
    dirtyRef.current = true
  }, [pushHelpEvent])

  const recordProgressiveHintReveal = useCallback(
    (payload: {
      level: 1 | 2 | 3 | 4 | 5
      firstHintLevel: 1 | 2 | 3 | 4 | 5
      firstHintAt: string
      revealedLevels: readonly (1 | 2 | 3 | 4 | 5)[]
      independentAttemptSealedAt: string | null
      solutionUnlockReason: 'submitted' | 'gave_up' | 'solved' | null
    }) => {
      const now = Date.now()
      lastActivityMsRef.current = now
      const m = metricsRef.current
      if (m.firstHintLevel === null) m.firstHintLevel = payload.firstHintLevel
      if (m.firstHintAt === null) m.firstHintAt = payload.firstHintAt
      if (m.firstHintAtMs === null) {
        m.firstHintAtMs = Math.max(0, now - startedAtMsRef.current)
      }
      m.revealedHintLevels = Array.from(new Set([...m.revealedHintLevels, ...payload.revealedLevels])).sort(
        (a, b) => a - b,
      )
      if (m.independentAttemptSealedAt === null && payload.independentAttemptSealedAt) {
        m.independentAttemptSealedAt = payload.independentAttemptSealedAt
      }
      if (payload.solutionUnlockReason && m.solutionUnlockReason === null) {
        m.solutionUnlockReason = payload.solutionUnlockReason
      }
      if (payload.level === 5) {
        m.viewedSolution = true
        if (!m.solved) m.viewedSolutionBeforeSolve = true
      } else {
        m.openedSkeletonHint = true
        if (!m.solved) m.openedSkeletonHintBeforeSolve = true
      }
      pushHelpEvent(
        payload.level === 5 ? 'solution_peek' : 'hint',
        payload.level === 5 ? 'solution' : 'hint',
        `level:${payload.level}`,
      )
      dirtyRef.current = true
    },
    [pushHelpEvent],
  )

  const recordExplicitGiveUp = useCallback(() => {
    const nowIso = new Date().toISOString()
    const m = metricsRef.current
    if (m.gaveUpAt === null) m.gaveUpAt = nowIso
    if (m.independentAttemptSealedAt === null) m.independentAttemptSealedAt = nowIso
    if (m.solutionUnlockReason === null) m.solutionUnlockReason = 'gave_up'
    dirtyRef.current = true
  }, [])

  const recordMentorOpen = useCallback(() => {
    const now = Date.now()
    lastActivityMsRef.current = now
    const m = metricsRef.current
    m.openedMentorCount += 1
    pushHelpEvent('mentor', 'ai')
    if (!m.solved) {
      m.openedMentorBeforeSolve = true
      if (m.firstHintAtMs === null) {
        m.firstHintAtMs = Math.max(0, now - startedAtMsRef.current)
      }
    }
    dirtyRef.current = true
  }, [pushHelpEvent])

  const recordReset = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.resetCount += 1
    dirtyRef.current = true
  }, [])

  const recordFormat = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.formatCount += 1
    dirtyRef.current = true
  }, [])

  const recordCopy = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.copyCount += 1
    dirtyRef.current = true
  }, [])

  const recordCustomCaseAdded = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.customTestCasesAdded += 1
    dirtyRef.current = true
  }, [])

  const recordExecution = useCallback(
    (action: 'run' | 'submit', execution: ExecutionResult, code: string) => {
      lastActivityMsRef.current = Date.now()
      const m = metricsRef.current
      const elapsed = Math.max(0, Date.now() - startedAtMsRef.current)

      m.finalCodeChars = code.length
      m.finalCodeLines = code.split('\n').length
      if (code.length > m.peakCodeChars) m.peakCodeChars = code.length

      if (action === 'run') {
        m.runCount += 1
        if (m.timeToFirstRunMs === null) m.timeToFirstRunMs = elapsed
        if (execution.verdict === 'Accepted') m.runsPassedCount += 1
        else m.runsFailedCount += 1
      } else {
        m.submitCount += 1
        if (m.timeToFirstRunMs === null) m.timeToFirstRunMs = elapsed
      }

      m.verdicts.push(execution.verdict)
      const errType = extractErrorType(execution)
      if (errType) m.errorTypes.push(errType)

      // Track run-to-run pass curve (% of tests passed)
      const totalTests = execution.results.length
      const passedTests = totalTests > 0 ? execution.results.filter((r) => r.passed).length : undefined
      if (m.firstRun === null) {
        const seq = ++m.eventSeq
        const firstRunKey = `${sessionIdRef.current}:first-run:${seq}`
        if (!m.processedEventKeys.includes(firstRunKey)) {
          m.processedEventKeys.push(firstRunKey)
        }
        m.firstRun = {
          eventKey: firstRunKey,
          recordedAt: new Date().toISOString(),
          elapsedMs: elapsed,
          verdict: execution.verdict,
          ...(typeof passedTests === 'number' ? { passedTests } : {}),
          ...(totalTests > 0 ? { totalTests } : {}),
          outcomeAuthority: m.executionAuthority,
        }
      }
      if (totalTests > 0 && passedTests !== undefined) {
        m.runPassCurve.push(Math.round((passedTests / totalTests) * 100))
      } else {
        m.runPassCurve.push(execution.verdict === 'Accepted' ? 100 : 0)
      }

      // Track error-to-fix recovery latency
      const now = Date.now()
      const prevErr = lastFailedErrorRef.current
      if (prevErr && (!errType || errType !== prevErr.errorType)) {
        const recoveryMs = Math.max(0, now - prevErr.atMs)
        if (recoveryMs > 0 && recoveryMs < 30 * 60 * 1000) {
          m.errorRecoveryMsList.push(recoveryMs)
        }
        lastFailedErrorRef.current = errType ? { errorType: errType, atMs: now } : null
      } else if (!prevErr && errType) {
        lastFailedErrorRef.current = { errorType: errType, atMs: now }
      }

      if (execution.verdict === 'Accepted') {
        if (m.bestRuntimeMs === null || execution.executionTimeMs < m.bestRuntimeMs) {
          m.bestRuntimeMs = execution.executionTimeMs
        }
        if (
          execution.memoryUsageMb > 0 &&
          (m.bestMemoryMb === null || execution.memoryUsageMb < m.bestMemoryMb)
        ) {
          m.bestMemoryMb = execution.memoryUsageMb
        }
        if (action === 'submit') {
          m.jsIdioms = extractJsIdioms(code)
          attemptPausedAfterAcceptRef.current = true
          if (m.timeToFirstPassMs === null) m.timeToFirstPassMs = elapsed
          if (m.firstPass === null) {
            const seq = ++m.eventSeq
            const firstPassKey = `${sessionIdRef.current}:first-pass:${seq}`
            if (!m.processedEventKeys.includes(firstPassKey)) {
              m.processedEventKeys.push(firstPassKey)
            }
            const wasAssisted =
              m.viewedSolutionBeforeSolve ||
              m.openedSkeletonHintBeforeSolve ||
              m.openedMentorBeforeSolve ||
              m.viewedThinkingBeforeSolve ||
              m.viewedSimulationBeforeSolve ||
              m.openedNotesBeforeSolve ||
              m.declaredExternalHelp.declared === true
            const helpLevelAtPass: HelpEventEntry['helpLevel'] = m.viewedSolutionBeforeSolve
              ? 'solution'
              : m.openedMentorBeforeSolve
                ? 'ai'
                : m.openedSkeletonHintBeforeSolve || m.viewedThinkingBeforeSolve
                  ? 'hint'
                  : m.openedNotesBeforeSolve
                    ? 'docs'
                    : m.declaredExternalHelp.declared === true
                      ? 'solution'
                      : m.declaredExternalHelp.declared === null
                        ? 'unknown'
                        : 'none'
            m.firstPass = {
              eventKey: firstPassKey,
              recordedAt: new Date().toISOString(),
              elapsedMs: elapsed,
              outcomeAuthority: m.executionAuthority,
              wasAssisted,
              helpLevelAtPass,
              independenceStatusAtPass: wasAssisted
                ? 'assisted'
                : m.executionAuthority === 'unknown'
                  ? 'unknown'
                  : m.executionAuthority === 'self_reported'
                    ? 'unverified'
                    : 'independent',
            }
          }
          if (!m.solved) {
            m.solved = true
            m.qualifyingVerdict = execution.verdict
            // Historical legacy flag only; server computes v1 independenceAssessment.
            m.solvedIndependently =
              !m.viewedSolutionBeforeSolve &&
              !m.openedSkeletonHintBeforeSolve &&
              !m.openedMentorBeforeSolve &&
              !m.viewedThinkingBeforeSolve &&
              !m.viewedSimulationBeforeSolve &&
              !m.openedNotesBeforeSolve
          }
        }
      }

      dirtyRef.current = true
      if (action === 'submit') flush(false)
    },
    [flush],
  )

  const recordReflection = useCallback(
    (reflection: {
      confidence?: 'shaky' | 'solid' | 'mastered'
      perceivedDifficulty?: 'easy' | 'fair' | 'hard'
      approach?: 'optimal' | 'brute-force' | 'needed-hint'
    }) => {
      const m = metricsRef.current
      if (reflection.confidence) m.confidence = reflection.confidence
      if (reflection.perceivedDifficulty) m.perceivedDifficulty = reflection.perceivedDifficulty
      if (reflection.approach) m.approach = reflection.approach
      dirtyRef.current = true
      flush(false)
    },
    [flush],
  )

  const recordComplexity = useCallback(
    (complexity: {
      selectedTimeComplexity: string
      selectedSpaceComplexity: string
      timeComplexityCorrect: boolean
      spaceComplexityCorrect: boolean
      complexityCorrect: boolean
    }) => {
      const m = metricsRef.current
      m.selectedTimeComplexity = complexity.selectedTimeComplexity
      m.selectedSpaceComplexity = complexity.selectedSpaceComplexity
      m.timeComplexityCorrect = complexity.timeComplexityCorrect
      m.spaceComplexityCorrect = complexity.spaceComplexityCorrect
      m.complexityCorrect = complexity.complexityCorrect
      dirtyRef.current = true
      flush(false)
    },
    [flush],
  )

  const recordFollowUpUnlocked = useCallback(() => {
    metricsRef.current.followUpUnlocked = true
    dirtyRef.current = true
    flush(false)
  }, [flush, pushLifecycleEvent])

  const recordFollowUpExecution = useCallback(
    (passed: boolean) => {
      lastActivityMsRef.current = Date.now()
      const m = metricsRef.current
      m.followUpUnlocked = true
      m.followUpAttempts += 1
      if (passed) {
        m.followUpPassedCount += 1
        m.followUpSolved = true
      }
      dirtyRef.current = true
      flush(false)
    },
    [flush],
  )

  const recordOutsideHelpDeclaration = useCallback(
    (noOutsideHelp: boolean, sources?: readonly string[]) => {
      const m = metricsRef.current
      m.declaredNoOutsideHelp = noOutsideHelp
      m.declaredExternalHelp = {
        declared: !noOutsideHelp,
        sources: noOutsideHelp ? [] : Array.from(new Set(sources?.length ? sources : ['external'])),
        declaredAt: new Date().toISOString(),
      }
      pushHelpEvent('external_help_declared', noOutsideHelp ? 'none' : 'solution')
      dirtyRef.current = true
      bumpMeta()
      flush(false)
    },
    [bumpMeta, flush, pushHelpEvent],
  )

  const recordPaste = useCallback(
    (charCount: number) => {
      const safeCount = Number.isFinite(charCount) ? Math.max(0, Math.round(charCount)) : 0
      if (safeCount <= 0) return
      const m = metricsRef.current
      m.pasteCount += 1
      m.pasteCharsTotal += safeCount
      dirtyRef.current = true
      bumpMeta()
    },
    [bumpMeta],
  )

  const recordContractAcknowledged = useCallback(() => {
    if (!modeContractAcknowledgedAtRef.current) {
      modeContractAcknowledgedAtRef.current = new Date().toISOString()
      dirtyRef.current = true
      bumpMeta()
    }
  }, [bumpMeta])

  const recordAutocompleteSetting = useCallback(
    (enabled: boolean) => {
      autocompleteEnabledRef.current = enabled
      dirtyRef.current = true
      bumpMeta()
    },
    [bumpMeta],
  )

  const switchToAssistedPractice = useCallback(
    (nextMode: 'practice' | 'learn'): string => {
      const previousSessionId = sessionIdRef.current
      const nowIso = new Date().toISOString()
      const elapsedMs = Math.max(0, Date.now() - startedAtMsRef.current)
      // Seal & flush the original attempt first so it stays preserved on the server.
      dirtyRef.current = true
      flush(true)

      const newSessionId = createTelemetryUuid()
      sessionIdRef.current = newSessionId
      preservedAttemptSessionIdRef.current = previousSessionId
      startedAtMsRef.current = Date.now()
      startedAtIsoRef.current = nowIso
      activeDurationMsRef.current = 0
      attemptActiveMsRef.current = 0
      attemptStartedAtMsRef.current = Date.now()
      attemptPausedAfterAcceptRef.current = false
      setActiveSeconds(0)
      setAttemptSeconds(0)

      const m = metricsRef.current
      const seq = ++m.eventSeq
      const transitionKey = `${newSessionId}:mode-switch:${seq}`
      m.processedEventKeys = [transitionKey]
      m.modeTransitions = [
        ...m.modeTransitions,
        {
          eventKey: transitionKey,
          fromMode: mode,
          toMode: nextMode,
          occurredAt: nowIso,
          elapsedMs,
          preservedAttemptSessionId: previousSessionId,
          reason: 'user_switched_to_assisted_practice',
        },
      ]
      m.helpTimeline = [
        {
          eventKey: transitionKey,
          type: 'mode_switch_assisted',
          helpLevel: 'hint',
          occurredAt: nowIso,
          elapsedMs,
          beforeFirstPass: m.firstPass === null && !m.solved,
          detail: `${mode} -> ${nextMode}`,
        },
      ]
      m.clientRevision = 0
      m.firstRun = null
      m.firstPass = null
      m.solved = false
      m.solvedIndependently = false
      m.qualifyingVerdict = null
      m.runCount = 0
      m.submitCount = 0
      m.runsPassedCount = 0
      m.runsFailedCount = 0
      dirtyRef.current = true
      bumpMeta()
      return previousSessionId
    },
    [bumpMeta, flush, mode],
  )

  const recordExecutionAuthority = useCallback(
    (
      authority:
        | 'server_verified'
        | 'client_sandbox'
        | 'mock_session'
        | 'self_reported'
        | 'unknown',
    ) => {
      metricsRef.current.executionAuthority = authority
      dirtyRef.current = true
    },
    [],
  )

  const getSnapshotForSubmission = useCallback(() => {
    const m = metricsRef.current
    const attemptElapsed =
      attemptActiveMsRef.current > 0
        ? attemptActiveMsRef.current
        : Math.max(0, Date.now() - attemptStartedAtMsRef.current)
    return {
      sessionId: sessionIdRef.current,
      variantId,
      practiceMode: mode,
      autocompleteEnabled: autocompleteEnabledRef.current,
      pasteCount: m.pasteCount,
      pasteCharsTotal: m.pasteCharsTotal,
      declaredNoOutsideHelp: m.declaredNoOutsideHelp,
      solveDurationMs: attemptElapsed,
      usedHint: m.openedSkeletonHint || m.viewedThinking,
      viewedSolution: m.viewedSolutionBeforeSolve || m.viewedSolution,
      usedMentor: m.openedMentorCount > 0,
      outcomeAuthority: m.executionAuthority,
      declaredExternalHelp: m.declaredExternalHelp,
      helpTimeline: m.helpTimeline.slice(-200),
    }
  }, [mode, variantId])

  return {
    sessionId: sessionIdRef.current,
    activeSeconds,
    attemptSeconds,
    recordCodeChange,
    recordTabChange,
    recordSkeletonHint,
    recordProgressiveHintReveal,
    recordExplicitGiveUp,
    recordMentorOpen,
    recordReset,
    resetAttemptTimer,
    recordFormat,
    recordCopy,
    recordCustomCaseAdded,
    recordExecution,
    recordReflection,
    recordComplexity,
    recordFollowUpUnlocked,
    recordFollowUpExecution,
    recordOutsideHelpDeclaration,
    recordPaste,
    recordContractAcknowledged,
    recordAutocompleteSetting,
    switchToAssistedPractice,
    recordExecutionAuthority,
    pasteCount: metricsRef.current.pasteCount,
    pasteCharsTotal: metricsRef.current.pasteCharsTotal,
    declaredNoOutsideHelp: metricsRef.current.declaredNoOutsideHelp,
    declaredExternalHelp: metricsRef.current.declaredExternalHelp,
    preservedAttemptSessionId: preservedAttemptSessionIdRef.current,
    autocompleteEnabled: autocompleteEnabledRef.current,
    getSnapshotForSubmission,
    flush,
  }
}
