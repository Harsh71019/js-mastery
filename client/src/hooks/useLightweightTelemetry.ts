import { useEffect, useRef, useCallback } from 'react'
import { createTelemetryUuid, extractJsIdioms } from '@/utils/telemetryHelpers'

const IDLE_THRESHOLD_MS = 60_000
const FLUSH_INTERVAL_MS = 25_000

export type LightweightProblemType = 'mcq' | 'trick' | 'ui' | 'flash_drill'

export interface LightweightTelemetryConfig {
  readonly problemId: string
  readonly problemTitle?: string
  readonly category?: string
  readonly difficulty?: string
  readonly patternTag?: string
  readonly problemType: LightweightProblemType
  readonly mode?: 'practice' | 'recall' | 'drill'
}

export interface LightweightTelemetryHandle {
  readonly recordInteraction: (charsDelta?: number) => void
  readonly recordSolutionPeek: () => void
  readonly recordNotesOpen: () => void
  readonly recordAttempt: (passed: boolean, passPct?: number, code?: string) => void
  readonly recordReset: () => void
  readonly flush: (isFinal?: boolean) => void
}

export const useLightweightTelemetry = (
  config: LightweightTelemetryConfig,
): LightweightTelemetryHandle => {
  const sessionIdRef = useRef<string>(createTelemetryUuid())
  const startedAtMsRef = useRef<number>(Date.now())
  const startedAtIsoRef = useRef<string>(new Date(startedAtMsRef.current).toISOString())
  const lastActivityMsRef = useRef<number>(Date.now())
  const activeDurationMsRef = useRef<number>(0)
  const dirtyRef = useRef<boolean>(false)
  const configRef = useRef(config)
  configRef.current = config

  const metricsRef = useRef({
    firstKeystrokeMs: null as number | null,
    timeToFirstRunMs: null as number | null,
    timeToFirstPassMs: null as number | null,
    keystrokeCount: 0,
    charsTyped: 0,
    charsDeleted: 0,
    resetCount: 0,
    viewedSolution: false,
    viewedSolutionBeforeSolve: false,
    solutionPeekAtMs: null as number | null,
    openedNotes: false,
    tabSwitchCount: 0,
    runCount: 0,
    submitCount: 0,
    runsPassedCount: 0,
    runsFailedCount: 0,
    runPassCurve: [] as number[],
    verdicts: [] as string[],
    jsIdioms: [] as string[],
    solved: false,
    solvedIndependently: false,
  })

  const buildPayload = useCallback((isFinal: boolean) => {
    const now = Date.now()
    const m = metricsRef.current
    const c = configRef.current
    return {
      problemId: c.problemId,
      problemTitle: c.problemTitle,
      category: c.category,
      difficulty: c.difficulty,
      patternTag: c.patternTag,
      problemType: c.problemType,
      mode: c.mode ?? (c.problemType === 'flash_drill' ? 'drill' : 'practice'),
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
      resetCount: m.resetCount,
      viewedSolution: m.viewedSolution,
      viewedSolutionBeforeSolve: m.viewedSolutionBeforeSolve,
      solutionPeekAtMs: m.solutionPeekAtMs,
      openedNotes: m.openedNotes,
      tabSwitchCount: m.tabSwitchCount,
      runCount: m.runCount,
      submitCount: m.submitCount,
      runsPassedCount: m.runsPassedCount,
      runsFailedCount: m.runsFailedCount,
      runPassCurve: m.runPassCurve.slice(-100),
      verdicts: m.verdicts.slice(-100),
      jsIdioms: m.jsIdioms.slice(0, 30),
      solved: m.solved,
      solvedIndependently: m.solvedIndependently,
      isFinal,
    }
  }, [])

  const flush = useCallback(
    (isFinal = false) => {
      const m = metricsRef.current
      const hasActivity =
        activeDurationMsRef.current >= 3000 ||
        m.submitCount > 0 ||
        m.runCount > 0 ||
        m.keystrokeCount > 0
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

  useEffect(() => {
    const touch = () => {
      lastActivityMsRef.current = Date.now()
    }
    const onVisibility = () => {
      if (document.hidden) {
        metricsRef.current.tabSwitchCount += 1
        dirtyRef.current = true
        flush(false)
      } else {
        touch()
      }
    }
    const onPageHide = () => flush(true)

    const tick = window.setInterval(() => {
      if (!document.hidden && Date.now() - lastActivityMsRef.current < IDLE_THRESHOLD_MS) {
        activeDurationMsRef.current += 1000
        dirtyRef.current = true
      }
    }, 1000)

    const flushTimer = window.setInterval(() => flush(false), FLUSH_INTERVAL_MS)

    window.addEventListener('keydown', touch, { passive: true })
    window.addEventListener('pointerdown', touch, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.clearInterval(tick)
      window.clearInterval(flushTimer)
      window.removeEventListener('keydown', touch)
      window.removeEventListener('pointerdown', touch)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      flush(true)
    }
  }, [flush])

  const recordInteraction = useCallback((charsDelta = 0) => {
    const now = Date.now()
    lastActivityMsRef.current = now
    const m = metricsRef.current
    if (m.firstKeystrokeMs === null) {
      m.firstKeystrokeMs = Math.max(0, now - startedAtMsRef.current)
    }
    if (charsDelta > 0 && charsDelta < 20) {
      m.charsTyped += charsDelta
      m.keystrokeCount += charsDelta
    } else if (charsDelta < 0) {
      const del = Math.abs(charsDelta)
      m.charsDeleted += del
      m.keystrokeCount += del
    }
    dirtyRef.current = true
  }, [])

  const recordSolutionPeek = useCallback(() => {
    const now = Date.now()
    lastActivityMsRef.current = now
    const m = metricsRef.current
    m.viewedSolution = true
    if (!m.solved) {
      m.viewedSolutionBeforeSolve = true
      if (m.solutionPeekAtMs === null) {
        m.solutionPeekAtMs = Math.max(0, now - startedAtMsRef.current)
      }
    }
    dirtyRef.current = true
  }, [])

  const recordNotesOpen = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.openedNotes = true
    dirtyRef.current = true
  }, [])

  const recordAttempt = useCallback(
    (passed: boolean, passPct?: number, code?: string) => {
      const now = Date.now()
      lastActivityMsRef.current = now
      const elapsed = Math.max(0, now - startedAtMsRef.current)
      const m = metricsRef.current

      m.submitCount += 1
      m.runCount += 1
      if (m.timeToFirstRunMs === null) m.timeToFirstRunMs = elapsed
      if (passed) {
        m.runsPassedCount += 1
        m.verdicts.push('accepted')
        if (m.timeToFirstPassMs === null) m.timeToFirstPassMs = elapsed
        if (!m.solved) {
          m.solved = true
          m.solvedIndependently = !m.viewedSolutionBeforeSolve
        }
        if (code) {
          m.jsIdioms = extractJsIdioms(code)
        }
      } else {
        m.runsFailedCount += 1
        m.verdicts.push('wrong-answer')
      }

      const pct = typeof passPct === 'number' ? Math.max(0, Math.min(100, Math.round(passPct))) : passed ? 100 : 0
      m.runPassCurve.push(pct)

      dirtyRef.current = true
      flush(false)
    },
    [flush],
  )

  const recordReset = useCallback(() => {
    lastActivityMsRef.current = Date.now()
    metricsRef.current.resetCount += 1
    dirtyRef.current = true
  }, [])

  return {
    recordInteraction,
    recordSolutionPeek,
    recordNotesOpen,
    recordAttempt,
    recordReset,
    flush,
  }
}
