import { useEffect, useRef, useCallback, useState } from 'react'
import type { Problem } from '@/types/problem'
import type { ExecutionResult } from '@/runner/executor'

const IDLE_THRESHOLD_MS = 60_000
const FLUSH_INTERVAL_MS = 20_000

const createUuid = (): string => {
  if (typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function') {
    return window.crypto.randomUUID()
  }
  const bytes = window.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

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
  readonly getSnapshotForSubmission: () => {
    sessionId: string
    solveDurationMs: number
    usedHint: boolean
    viewedSolution: boolean
    usedMentor: boolean
  }
  readonly flush: (isFinal?: boolean) => void
}

export const useCodingTelemetry = (
  problem: Problem,
  mode: 'practice' | 'recall',
  initialCode: string,
): CodingTelemetryState => {
  const sessionIdRef = useRef<string>(createUuid())
  const startedAtMsRef = useRef<number>(Date.now())
  const startedAtIsoRef = useRef<string>(new Date(startedAtMsRef.current).toISOString())
  const lastActivityMsRef = useRef<number>(Date.now())
  const activeDurationMsRef = useRef<number>(0)
  const attemptStartedAtMsRef = useRef<number>(Date.now())
  const attemptActiveMsRef = useRef<number>(0)
  const attemptPausedAfterAcceptRef = useRef<boolean>(false)
  const [activeSeconds, setActiveSeconds] = useState(0)
  const [attemptSeconds, setAttemptSeconds] = useState(0)

  const currentTabRef = useRef<string>('description')
  const tabEnteredAtRef = useRef<number>(Date.now())

  const metricsRef = useRef({
    firstKeystrokeMs: null as number | null,
    timeToFirstRunMs: null as number | null,
    timeToFirstPassMs: null as number | null,
    keystrokeCount: 0,
    pasteCount: 0,
    pasteCharsTotal: 0,
    resetCount: 0,
    formatCount: 0,
    copyCount: 0,
    finalCodeLines: initialCode.split('\n').length,
    finalCodeChars: initialCode.length,
    peakCodeChars: initialCode.length,
    viewedThinking: false,
    thinkingTimeMs: 0,
    viewedSimulation: false,
    simulationTimeMs: 0,
    viewedSolution: false,
    solutionTimeMs: 0,
    viewedSolutionBeforeSolve: false,
    openedSkeletonHint: false,
    openedMentorCount: 0,
    openedNotes: false,
    customTestCasesAdded: 0,
    tabSwitchCount: 0,
    runCount: 0,
    submitCount: 0,
    runsPassedCount: 0,
    runsFailedCount: 0,
    verdicts: [] as string[],
    errorTypes: [] as string[],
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
        mode,
        startedAt: startedAtIsoRef.current,
        endedAt: new Date(now).toISOString(),
        activeDurationMs: activeDurationMsRef.current,
        totalDurationMs: Math.max(activeDurationMsRef.current, now - startedAtMsRef.current),
        firstKeystrokeMs: m.firstKeystrokeMs,
        timeToFirstRunMs: m.timeToFirstRunMs,
        timeToFirstPassMs: m.timeToFirstPassMs,
        keystrokeCount: m.keystrokeCount,
        pasteCount: m.pasteCount,
        pasteCharsTotal: m.pasteCharsTotal,
        resetCount: m.resetCount,
        formatCount: m.formatCount,
        copyCount: m.copyCount,
        finalCodeLines: m.finalCodeLines,
        finalCodeChars: m.finalCodeChars,
        peakCodeChars: m.peakCodeChars,
        viewedThinking: m.viewedThinking,
        thinkingTimeMs: m.thinkingTimeMs,
        viewedSimulation: m.viewedSimulation,
        simulationTimeMs: m.simulationTimeMs,
        viewedSolution: m.viewedSolution,
        solutionTimeMs: m.solutionTimeMs,
        viewedSolutionBeforeSolve: m.viewedSolutionBeforeSolve,
        openedSkeletonHint: m.openedSkeletonHint,
        openedMentorCount: m.openedMentorCount,
        openedNotes: m.openedNotes,
        customTestCasesAdded: m.customTestCasesAdded,
        tabSwitchCount: m.tabSwitchCount,
        runCount: m.runCount,
        submitCount: m.submitCount,
        runsPassedCount: m.runsPassedCount,
        runsFailedCount: m.runsFailedCount,
        verdicts: m.verdicts.slice(-100),
        errorTypes: m.errorTypes.slice(-100),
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
    [accumulateCurrentTabTime, mode],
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
      const payload = JSON.stringify(buildPayload(isFinal))

      if (isFinal && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' })
        if (navigator.sendBeacon(url, blob)) return
      }

      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: payload.length < 60_000,
      }).catch(() => {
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

    const onVisibilityChange = () => {
      if (document.hidden) {
        metricsRef.current.tabSwitchCount += 1
        dirtyRef.current = true
        flush(false)
      } else {
        touchActivity()
        tabEnteredAtRef.current = Date.now()
      }
    }

    const onPageHide = () => {
      flush(true)
    }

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

    window.addEventListener('keydown', touchActivity, { passive: true })
    window.addEventListener('pointerdown', touchActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.clearInterval(tickTimer)
      window.clearInterval(flushTimer)
      window.removeEventListener('keydown', touchActivity)
      window.removeEventListener('pointerdown', touchActivity)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      flush(true)
    }
  }, [flush])

  const resetAttemptTimer = useCallback(() => {
    attemptActiveMsRef.current = 0
    attemptStartedAtMsRef.current = Date.now()
    attemptPausedAfterAcceptRef.current = false
    setAttemptSeconds(0)
  }, [])

  const recordCodeChange = useCallback((prevCode: string, nextCode: string) => {
    lastActivityMsRef.current = Date.now()
    if (attemptPausedAfterAcceptRef.current && nextCode !== prevCode) {
      attemptActiveMsRef.current = 0
      attemptStartedAtMsRef.current = Date.now()
      attemptPausedAfterAcceptRef.current = false
      setAttemptSeconds(0)
    }
    const m = metricsRef.current
    const delta = nextCode.length - prevCode.length

    if (m.firstKeystrokeMs === null && nextCode !== prevCode) {
      m.firstKeystrokeMs = Math.max(0, Date.now() - startedAtMsRef.current)
    }

    // Heuristic: single change adding >= 20 chars is almost certainly a paste
    if (delta >= 20) {
      m.pasteCount += 1
      m.pasteCharsTotal += delta
    } else if (delta !== 0) {
      m.keystrokeCount += Math.abs(delta)
    }

    m.finalCodeChars = nextCode.length
    m.finalCodeLines = nextCode.split('\n').length
    if (nextCode.length > m.peakCodeChars) m.peakCodeChars = nextCode.length
    dirtyRef.current = true
  }, [])

  const recordTabChange = useCallback(
    (tab: string) => {
      lastActivityMsRef.current = Date.now()
      accumulateCurrentTabTime()
      currentTabRef.current = tab
      const m = metricsRef.current
      if (tab === 'thinking') m.viewedThinking = true
      else if (tab === 'simulation') m.viewedSimulation = true
      else if (tab === 'notes') m.openedNotes = true
      else if (tab === 'solution') {
        m.viewedSolution = true
        if (!m.solved) m.viewedSolutionBeforeSolve = true
      }
      dirtyRef.current = true
    },
    [accumulateCurrentTabTime],
  )

  const recordSkeletonHint = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.openedSkeletonHint = true
    dirtyRef.current = true
  }, [])

  const recordMentorOpen = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.openedMentorCount += 1
    dirtyRef.current = true
  }, [])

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
          attemptPausedAfterAcceptRef.current = true
          if (m.timeToFirstPassMs === null) m.timeToFirstPassMs = elapsed
          if (!m.solved) {
            m.solved = true
            m.solvedIndependently = !m.viewedSolutionBeforeSolve && !m.openedSkeletonHint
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
  }, [flush])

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

  const getSnapshotForSubmission = useCallback(() => {
    const m = metricsRef.current
    const attemptElapsed =
      attemptActiveMsRef.current > 0
        ? attemptActiveMsRef.current
        : Math.max(0, Date.now() - attemptStartedAtMsRef.current)
    return {
      sessionId: sessionIdRef.current,
      solveDurationMs: attemptElapsed,
      usedHint: m.openedSkeletonHint || m.viewedThinking,
      viewedSolution: m.viewedSolutionBeforeSolve || m.viewedSolution,
      usedMentor: m.openedMentorCount > 0,
    }
  }, [])

  return {
    sessionId: sessionIdRef.current,
    activeSeconds,
    attemptSeconds,
    recordCodeChange,
    recordTabChange,
    recordSkeletonHint,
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
    getSnapshotForSubmission,
    flush,
  }
}
