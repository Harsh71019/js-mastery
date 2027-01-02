import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Clock,
  Lock,
  EyeOff,
  Play,
  Send,
  CheckCircle2,
  XCircle,
  RotateCcw,
  AlignLeft,
  Plus,
  Trash2,
  ShieldAlert,
  Sparkles,
  BookOpen,
  Lightbulb,
  FileText,
  Code2,
  Terminal,
  Settings,
} from 'lucide-react'
import { CodeEditor, type CodeEditorHandle } from '@/components/editor/CodeEditor'
import { EditorSettingsModal } from '@/components/editor/EditorSettingsModal'
import type { MobileCodeEditorHandle } from '@/components/editor/MobileCodeEditor'
import { MobileCodeToolbar } from '@/components/editor/MobileCodeToolbar'
import { useMobileViewport } from '@/hooks/useMobileViewport'

const MobileCodeEditor = lazy(() => import('@/components/editor/MobileCodeEditor'))
import { Button } from '@/components/ui/Button'
import { DifficultyBadge } from '@/components/ui/Badge'
import { MarkdownContent } from '@/components/ui/MarkdownContent'
import { Modal } from '@/components/ui/Modal'
import { runTests, type ExecutionResult, type TestResult, type Verdict } from '@/runner/executor'
import { extractErrorType } from '@/hooks/useCodingTelemetry'
import { enqueueTelemetryRetry } from '@/utils/telemetryQueue'
import { fetchWithRetry } from '@/utils/apiClient'
import { checkpointMockSessionApi, submitMockSessionApi } from '@/hooks/useMockSessions'
import type { TestCase } from '@/types/problem'
import {
  MOCK_PHASES,
  type CheckpointMockSessionRequest,
  type HydratedMockSession,
  type MockPhaseChecklist,
  type MockPhaseKey,
  type MockProblemTelemetry,
} from '@/types/mockSession'

interface MockActiveWorkspaceProps {
  readonly data: HydratedMockSession
  readonly onCompleted: (graded: HydratedMockSession) => void
}

interface ProblemRuntimeState {
  code: string
  codingSessionId: string
  checklist: MockPhaseChecklist
  telemetry: MockProblemTelemetry
  startedAtMs: number
  lastRunResults: readonly TestResult[] | null
  lastRunVerdict: Verdict | null
  oaRunAck: string | null
  customCases: Array<{ id: string; inputRaw: string; expectedRaw: string }>
}

const createUuid = (): string => {
  if (typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function') {
    return window.crypto.randomUUID()
  }
  return `cs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const formatCountdown = (seconds: number): string => {
  const clamped = Math.max(0, seconds)
  const mins = Math.floor(clamped / 60)
  const secs = clamped % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const toServerVerdict = (verdict: Verdict): string => {
  if (verdict === 'Accepted') return 'accepted'
  if (verdict === 'Wrong Answer') return 'wrong-answer'
  if (verdict === 'Time Limit Exceeded') return 'time-limit-exceeded'
  if (verdict === 'Memory Limit Exceeded') return 'memory-limit-exceeded'
  return 'error'
}

const formatValue = (val: unknown): string => {
  try {
    return JSON.stringify(val)
  } catch {
    return String(val)
  }
}

export const MockActiveWorkspace = ({
  data,
  onCompleted,
}: MockActiveWorkspaceProps): React.JSX.Element => {
  const { session, problems } = data
  const isOA = session.mode === 'oa'
  const editorRef = useRef<CodeEditorHandle>(null)
  const mobileEditorRef = useRef<MobileCodeEditorHandle>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const { isMobile, keyboardOpen, viewportHeight } = useMobileViewport()
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'output'>('problem')
  const [richEditor, setRichEditor] = useState(false)
  const useMobileCodeMirror = isMobile && !richEditor
  const [activeIdx, setActiveIdx] = useState(0)

  useEffect(() => {
    const scale = window.visualViewport?.scale ?? 1
    if (isMobile && scale === 1) {
      workspaceRef.current?.style.setProperty('--workspace-height', `${viewportHeight}px`)
    } else {
      workspaceRef.current?.style.removeProperty('--workspace-height')
    }
  }, [isMobile, viewportHeight])
  const [isRunning, setIsRunning] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [customInputRaw, setCustomInputRaw] = useState('')
  const [customExpectedRaw, setCustomExpectedRaw] = useState('')
  const [customCaseError, setCustomCaseError] = useState<string | null>(null)

  const initialStates = useMemo(() => {
    const map: Record<string, ProblemRuntimeState> = {}
    const now = Date.now()
    for (const entry of session.problems) {
      const hydrated = problems.find((p) => p.id === entry.problemId)
      map[entry.problemId] = {
        code: entry.code || hydrated?.starterCode || '',
        codingSessionId: entry.codingSessionId || createUuid(),
        checklist: { ...entry.checklist },
        telemetry: { ...entry.telemetry, errorTypes: [...(entry.telemetry.errorTypes ?? [])] },
        startedAtMs: now,
        lastRunResults: null,
        lastRunVerdict: null,
        oaRunAck: null,
        customCases: [],
      }
    }
    return map
  }, [session.problems, problems])

  const [states, setStates] = useState<Record<string, ProblemRuntimeState>>(initialStates)
  const statesRef = useRef(states)
  statesRef.current = states
  const pasteCharsByProblemRef = useRef<Map<string, number>>(new Map())

  const activeProblem = problems[activeIdx]
  const activeProblemId = activeProblem?.id ?? ''
  const activeState = states[activeProblemId]

  // Countdown timer synced to server expiresAt
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000)),
  )
  const autoSubmittedRef = useRef(false)

  // Track active duration (1s tick while tab is visible) & tab switches
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && activeProblemId) {
        setStates((prev) => {
          const cur = prev[activeProblemId]
          if (!cur) return prev
          return {
            ...prev,
            [activeProblemId]: {
              ...cur,
              telemetry: {
                ...cur.telemetry,
                tabSwitchCount: cur.telemetry.tabSwitchCount + 1,
              },
            },
          }
        })
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [activeProblemId])

  useEffect(() => {
    const interval = setInterval(() => {
      const nextSec = Math.max(
        0,
        Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
      )
      setRemainingSec(nextSec)

      if (!document.hidden && activeProblemId) {
        setStates((prev) => {
          const cur = prev[activeProblemId]
          if (!cur) return prev
          return {
            ...prev,
            [activeProblemId]: {
              ...cur,
              telemetry: {
                ...cur.telemetry,
                activeDurationMs: cur.telemetry.activeDurationMs + 1000,
              },
            },
          }
        })
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [session.expiresAt, activeProblemId])

  const sendCheckpoint = useCallback(
    async (problemId: string) => {
      const st = statesRef.current[problemId]
      if (!st) return
      try {
        await checkpointMockSessionApi(session.sessionId, {
          problemId,
          code: st.code,
          codingSessionId: st.codingSessionId,
          checklist: st.checklist,
          telemetry: st.telemetry,
        })
      } catch {
        // Non-blocking periodic checkpoint
      }
    },
    [session.sessionId],
  )

  // Periodic checkpoint every 20s
  useEffect(() => {
    const timer = setInterval(() => {
      if (activeProblemId) {
        void sendCheckpoint(activeProblemId)
      }
    }, 20_000)
    return () => clearInterval(timer)
  }, [activeProblemId, sendCheckpoint])

  const handleSwitchProblem = (nextIdx: number) => {
    if (nextIdx === activeIdx) return
    if (activeProblemId) void sendCheckpoint(activeProblemId)
    setActiveIdx(nextIdx)
    setCustomCaseError(null)
  }

  const handleCodeChange = (nextCode: string) => {
    if (!activeProblemId) return
    setStates((prev) => {
      const cur = prev[activeProblemId]
      if (!cur) return prev
      const delta = nextCode.length - cur.code.length
      const now = Date.now()
      const firstKeystrokeMs =
        cur.telemetry.firstKeystrokeMs ?? Math.max(100, now - cur.startedAtMs)
      const isPaste = delta >= 20
      if (isPaste) {
        pasteCharsByProblemRef.current.set(
          activeProblemId,
          (pasteCharsByProblemRef.current.get(activeProblemId) ?? 0) + delta,
        )
      }
      return {
        ...prev,
        [activeProblemId]: {
          ...cur,
          code: nextCode,
          telemetry: {
            ...cur.telemetry,
            firstKeystrokeMs,
            keystrokeCount: cur.telemetry.keystrokeCount + (isPaste ? 0 : Math.abs(delta)),
            pasteCount: cur.telemetry.pasteCount + (isPaste ? 1 : 0),
          },
        },
      }
    })
  }

  const togglePhase = (phase: MockPhaseKey) => {
    if (!activeProblemId) return
    setStates((prev) => {
      const cur = prev[activeProblemId]
      if (!cur) return prev
      return {
        ...prev,
        [activeProblemId]: {
          ...cur,
          checklist: {
            ...cur.checklist,
            [phase]: !cur.checklist[phase],
          },
        },
      }
    })
  }

  const handleResetCode = () => {
    if (!activeProblem) return
    handleCodeChange(activeProblem.starterCode || '')
  }

  const handleAddCustomCase = () => {
    if (!activeProblemId) return
    setCustomCaseError(null)
    try {
      const parsedInput = JSON.parse(customInputRaw)
      const parsedExpected = JSON.parse(customExpectedRaw)
      if (!Array.isArray(parsedInput)) {
        setCustomCaseError('Input must be a JSON array of arguments, e.g. [[2,7,11,15], 9]')
        return
      }
      setStates((prev) => {
        const cur = prev[activeProblemId]
        if (!cur) return prev
        return {
          ...prev,
          [activeProblemId]: {
            ...cur,
            customCases: [
              ...cur.customCases,
              {
                id: `${Date.now()}`,
                inputRaw: JSON.stringify(parsedInput),
                expectedRaw: JSON.stringify(parsedExpected),
              },
            ],
            telemetry: {
              ...cur.telemetry,
              customTestCasesAdded: cur.telemetry.customTestCasesAdded + 1,
            },
          },
        }
      })
      setCustomInputRaw('')
      setCustomExpectedRaw('')
    } catch {
      setCustomCaseError('Invalid JSON. Example input: [[1, 2, 3], 5], expected: [1, 2]')
    }
  }

  const handleRemoveCustomCase = (caseId: string) => {
    if (!activeProblemId) return
    setStates((prev) => {
      const cur = prev[activeProblemId]
      if (!cur) return prev
      return {
        ...prev,
        [activeProblemId]: {
          ...cur,
          customCases: cur.customCases.filter((c) => c.id !== caseId),
        },
      }
    })
  }

  const handleRunTests = async () => {
    if (!activeProblem || !activeState || isRunning) return
    setIsRunning(true)
    if (isMobile) {
      setMobileTab('output')
    }
    try {
      const customParsed: TestCase[] = activeState.customCases.map((c) => ({
        input: JSON.parse(c.inputRaw) as unknown,
        expected: JSON.parse(c.expectedRaw) as unknown,
        custom: true,
      }))
      const testsToRun: TestCase[] = [...(activeProblem.tests ?? []), ...customParsed]
      const execution: ExecutionResult = await runTests(
        activeState.code,
        activeProblem.functionName,
        testsToRun,
        activeProblem.testRunnerWrapper,
      )
      const now = Date.now()
      const passedAll = execution.verdict === 'Accepted'
      const errType = extractErrorType(execution)

      setStates((prev) => {
        const cur = prev[activeProblem.id]
        if (!cur) return prev
        const elapsed = Math.max(100, now - cur.startedAtMs)
        return {
          ...prev,
          [activeProblem.id]: {
            ...cur,
            // In OA mode, hide test verdicts & per-case output until final submit
            lastRunResults: isOA ? null : execution.results,
            lastRunVerdict: isOA ? null : execution.verdict,
            oaRunAck: isOA
              ? `Executed at ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} (${execution.executionTimeMs.toFixed(1)} ms) — test verdicts remain hidden in OA mode until final submit.`
              : null,
            telemetry: {
              ...cur.telemetry,
              timeToFirstRunMs: cur.telemetry.timeToFirstRunMs ?? elapsed,
              timeToFirstPassMs:
                cur.telemetry.timeToFirstPassMs ?? (passedAll ? elapsed : null),
              runCount: cur.telemetry.runCount + 1,
              runsPassedCount: cur.telemetry.runsPassedCount + (passedAll ? 1 : 0),
              runsFailedCount: cur.telemetry.runsFailedCount + (passedAll ? 0 : 1),
              errorTypes: errType
                ? [...cur.telemetry.errorTypes, errType]
                : cur.telemetry.errorTypes,
            },
          },
        }
      })

      void sendCheckpoint(activeProblem.id)
    } finally {
      setIsRunning(false)
    }
  }

  const finalizeSession = useCallback(
    async (endedReason: 'submitted' | 'expired') => {
      if (isSubmitting) return
      setIsSubmitting(true)
      setConfirmSubmitOpen(false)
      setSubmitError(null)

      try {
        const allowClientFallback =
          import.meta.env.VITE_ALLOW_CLIENT_SUBMIT_FALLBACK === 'true'
        const finalProblemPayloads: CheckpointMockSessionRequest[] = []

        if (allowClientFallback) {
          for (const problem of problems) {
            const st = statesRef.current[problem.id]
            if (!st) continue

            let fullTests: readonly TestCase[] = problem.tests ?? []
            let wrapper = problem.testRunnerWrapper
            try {
              const res = await fetchWithRetry(
                `/api/problems/${encodeURIComponent(problem.id)}/submit-tests`,
              )
              if (res.ok) {
                const json = (await res.json()) as {
                  data?: { tests?: TestCase[]; testRunnerWrapper?: string }
                }
                if (Array.isArray(json.data?.tests)) {
                  fullTests = json.data.tests
                  wrapper = json.data.testRunnerWrapper ?? wrapper
                }
              }
            } catch {
              // Fallback to visible tests if submit-tests fetch fails
            }

            const execution = await runTests(st.code, problem.functionName, fullTests, wrapper)
            const passedTests = execution.results.filter((r) => r.passed).length
            const totalTests = execution.results.length
            let hiddenTestsTotal = 0
            let hiddenTestsPassed = 0
            fullTests.forEach((tc, idx) => {
              if (tc.hidden) {
                hiddenTestsTotal++
                if (execution.results[idx]?.passed) hiddenTestsPassed++
              }
            })

            const serverVerdict = toServerVerdict(execution.verdict)
            const errType = extractErrorType(execution)
            const finalTelemetry: MockProblemTelemetry = {
              ...st.telemetry,
              errorTypes: errType ? [...st.telemetry.errorTypes, errType] : st.telemetry.errorTypes,
            }

            finalProblemPayloads.push({
              problemId: problem.id,
              code: st.code,
              codingSessionId: st.codingSessionId,
              checklist: st.checklist,
              telemetry: finalTelemetry,
              result: {
                submitted: true,
                verdict: serverVerdict,
                passedTests,
                totalTests,
                hiddenTestsPassed,
                hiddenTestsTotal,
                executionTimeMs: Number(execution.executionTimeMs.toFixed(2)),
              },
            })
          }
        } else {
          // Server-verified OA/Mock grading: send code + telemetry only; hidden tests run strictly on server
          for (const problem of problems) {
            const st = statesRef.current[problem.id]
            if (!st) continue
            finalProblemPayloads.push({
              problemId: problem.id,
              code: st.code,
              codingSessionId: st.codingSessionId,
              checklist: st.checklist,
              telemetry: st.telemetry,
            })
          }
        }

        const graded = await submitMockSessionApi(session.sessionId, {
          endedReason,
          problems: finalProblemPayloads,
        })

        // Sync to existing CodingSession telemetry engine (best effort) using authoritative server results
        const endedIso = new Date().toISOString()
        const gradedByProblemId = new Map(
          graded.session.problems.map((p) => [p.problemId, p]),
        )
        for (const problem of problems) {
          const st = statesRef.current[problem.id]
          if (!st) continue
          const gradedEntry = gradedByProblemId.get(problem.id)
          const solved = gradedEntry?.result.verdict === 'accepted'
          const finalTelemetry = gradedEntry?.telemetry ?? st.telemetry
          const lines = st.code.split('\n').length
          const uiVerdictLabel =
            gradedEntry?.result.verdict === 'accepted'
              ? 'Accepted'
              : gradedEntry?.result.verdict === 'time-limit-exceeded'
                ? 'Time Limit Exceeded'
                : gradedEntry?.result.verdict === 'memory-limit-exceeded'
                  ? 'Memory Limit Exceeded'
                  : gradedEntry?.result.verdict === 'error'
                    ? 'Runtime Error'
                    : 'Wrong Answer'

          const telemetryUrl = `/api/telemetry/sessions/${encodeURIComponent(st.codingSessionId)}`
          const telemetryBody = JSON.stringify({
            problemId: problem.id,
            problemTitle: problem.title,
            category: problem.category,
            difficulty: problem.difficulty,
            mode: isOA ? 'oa' : 'mock',
            executionAuthority: allowClientFallback ? 'client_sandbox' : 'server_verified',
            // Mock workspace does not yet prompt for outside-help declaration: unknown stays unknown.
            declaredNoOutsideHelp: null,
            qualifyingVerdict: uiVerdictLabel,
            clientRevision: 1,
            startedAt: session.startedAt,
            endedAt: endedIso,
            activeDurationMs: finalTelemetry.activeDurationMs,
            totalDurationMs: Math.max(
              finalTelemetry.activeDurationMs,
              Date.now() - new Date(session.startedAt).getTime(),
            ),
            ...(finalTelemetry.firstKeystrokeMs !== null
              ? { firstKeystrokeMs: finalTelemetry.firstKeystrokeMs }
              : {}),
            ...(finalTelemetry.timeToFirstRunMs !== null
              ? { timeToFirstRunMs: finalTelemetry.timeToFirstRunMs }
              : {}),
            ...(finalTelemetry.timeToFirstPassMs !== null
              ? { timeToFirstPassMs: finalTelemetry.timeToFirstPassMs }
              : {}),
            keystrokeCount: finalTelemetry.keystrokeCount,
            pasteCount: finalTelemetry.pasteCount,
            pasteCharsTotal: pasteCharsByProblemRef.current.get(problem.id) ?? 0,
            resetCount: 0,
            formatCount: 0,
            copyCount: 0,
            finalCodeLines: lines,
            finalCodeChars: st.code.length,
            peakCodeChars: st.code.length,
            viewedThinking: false,
            viewedThinkingBeforeSolve: false,
            thinkingTimeMs: 0,
            viewedSimulation: false,
            viewedSimulationBeforeSolve: false,
            simulationTimeMs: 0,
            viewedSolution: false,
            solutionTimeMs: 0,
            viewedSolutionBeforeSolve: false,
            openedSkeletonHint: false,
            openedSkeletonHintBeforeSolve: false,
            openedMentorCount: 0,
            openedMentorBeforeSolve: false,
            openedNotes: false,
            openedNotesBeforeSolve: false,
            customTestCasesAdded: finalTelemetry.customTestCasesAdded,
            tabSwitchCount: finalTelemetry.tabSwitchCount,
            runCount: finalTelemetry.runCount,
            submitCount: 1,
            runsPassedCount: finalTelemetry.runsPassedCount + (solved ? 1 : 0),
            runsFailedCount: finalTelemetry.runsFailedCount + (solved ? 0 : 1),
            verdicts: [uiVerdictLabel],
            errorTypes: finalTelemetry.errorTypes,
            bestRuntimeMs: gradedEntry?.result.executionTimeMs ?? 0,
            bestMemoryMb: 0,
            solved,
            // Historical compatibility field only; v1 independenceAssessment stays unknown without declaration.
            solvedIndependently: false,
            isFinal: true,
          })

          void fetchWithRetry(
            telemetryUrl,
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: telemetryBody,
            },
            { retries: 1 },
          ).catch(() => {
            enqueueTelemetryRetry(st.codingSessionId, telemetryUrl, telemetryBody, 1)
          })
        }

        onCompleted(graded)
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Failed to grade session')
        setIsSubmitting(false)
      }
    },
    [isOA, isSubmitting, onCompleted, problems, session.sessionId, session.startedAt],
  )

  // Auto-submit when clock hits 00:00
  useEffect(() => {
    if (remainingSec === 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true
      void finalizeSession('expired')
    }
  }, [remainingSec, finalizeSession])

  if (!activeProblem || !activeState) {
    return (
      <div className="p-8 text-center text-sm text-foreground-muted">
        No problems loaded for this session.
      </div>
    )
  }

  const timerUrgency =
    remainingSec <= 180
      ? 'border-accent-red/50 bg-accent-red/15 text-accent-red animate-pulse'
      : remainingSec <= 600
        ? 'border-accent-amber/40 bg-accent-amber/12 text-accent-amber'
        : 'border-accent-blue/30 bg-accent-blue/10 text-accent-blue'

  const checklistDoneCount = MOCK_PHASES.filter((p) => activeState.checklist[p.key]).length

  return (
    <div
      ref={workspaceRef}
      className="flex flex-col h-[calc(var(--workspace-height,100dvh)-var(--app-header-height))] lg:min-h-[600px] overflow-hidden bg-bg-primary"
    >
      {/* Top Session Control Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-line bg-bg-secondary/90 px-3 sm:px-4 ${
          isMobile && keyboardOpen ? 'py-1.5' : 'py-2.5'
        } shrink-0`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest font-geist ${
              isOA
                ? 'border-accent-purple/35 bg-accent-purple/15 text-accent-purple'
                : 'border-accent-blue/35 bg-accent-blue/15 text-accent-blue'
            }`}
          >
            {isOA ? <EyeOff size={11} /> : <Clock size={11} />}
            {isOA ? 'OA Mode' : 'Mock Interview'}
          </span>

          {/* Problem Switcher */}
          <div className="flex items-center gap-1.5">
            {problems.map((p, idx) => {
              const st = states[p.id]
              const isSelected = idx === activeIdx
              const passedPreview = !isOA && st?.lastRunVerdict === 'Accepted'
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwitchProblem(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 max-lg:min-h-11 max-lg:px-3 text-xs font-semibold font-geist transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-accent-blue/60 bg-accent-blue/15 text-foreground'
                      : 'border-line bg-surface-muted/40 text-foreground-muted hover:text-foreground'
                  }`}
                >
                  <span>Q{idx + 1}</span>
                  {passedPreview && <CheckCircle2 size={12} className="text-accent-green" />}
                </button>
              )
            })}
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-accent-amber/25 bg-accent-amber/10 px-2.5 py-0.5 text-[10px] font-geist text-accent-amber">
            <Lock size={11} />
            Hints, Solution &amp; Mentor Locked
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Live Countdown */}
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 max-lg:min-h-11 font-geist text-sm font-bold tnum ${timerUrgency}`}
          >
            <Clock size={14} />
            {formatCountdown(remainingSec)}
          </div>

          <Button
            variant="primary"
            size="sm"
            isLoading={isSubmitting}
            onClick={() => setConfirmSubmitOpen(true)}
            className="max-lg:min-h-11"
          >
            <Send size={13} />
            Finish &amp; Grade
          </Button>
        </div>
      </div>

      {/* 6-Phase Interview Checklist Bar (hidden on mobile while keyboard is open) */}
      {!(isMobile && keyboardOpen) && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-line bg-bg-secondary/60 px-3 sm:px-4 py-2 shrink-0 no-scrollbar">
          <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist shrink-0 mr-1">
            Phases ({checklistDoneCount}/{MOCK_PHASES.length}):
          </span>
          {MOCK_PHASES.map((phase, idx) => {
            const checked = activeState.checklist[phase.key]
            return (
              <React.Fragment key={phase.key}>
                <button
                  type="button"
                  title={phase.hint}
                  onClick={() => togglePhase(phase.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 max-lg:min-h-11 max-lg:px-3 text-[11px] font-semibold font-geist transition-all shrink-0 cursor-pointer ${
                    checked
                      ? 'border-accent-green/40 bg-accent-green/15 text-accent-green'
                      : 'border-line bg-white/[0.02] text-foreground-muted hover:border-line-strong hover:text-foreground'
                  }`}
                >
                  <CheckCircle2
                    size={12}
                    className={checked ? 'text-accent-green' : 'text-foreground-muted/40'}
                  />
                  {phase.label}
                </button>
                {idx < MOCK_PHASES.length - 1 && (
                  <span className="text-foreground-muted/40 text-xs shrink-0">→</span>
                )}
              </React.Fragment>
            )
          })}
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex lg:hidden items-center border-b border-line bg-bg-secondary/80 backdrop-blur-md shrink-0 px-2.5 py-1.5 gap-1.5 z-20">
        <button
          type="button"
          aria-pressed={mobileTab === 'problem'}
          onClick={() => setMobileTab('problem')}
          className={`flex-1 min-h-11 rounded-full text-xs font-semibold font-geist uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === 'problem'
              ? 'bg-accent-blue/15 text-accent-blue border border-accent-blue/35'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          <FileText size={13} />
          <span>Problem</span>
        </button>
        <button
          type="button"
          aria-pressed={mobileTab === 'code'}
          onClick={() => setMobileTab('code')}
          className={`flex-1 min-h-11 rounded-full text-xs font-semibold font-geist uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === 'code'
              ? 'bg-accent-blue/15 text-accent-blue border border-accent-blue/35'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          <Code2 size={13} />
          <span>Code</span>
        </button>
        <button
          type="button"
          aria-pressed={mobileTab === 'output'}
          onClick={() => setMobileTab('output')}
          className={`flex-1 min-h-11 rounded-full text-xs font-semibold font-geist uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all relative cursor-pointer ${
            mobileTab === 'output'
              ? 'bg-accent-blue/15 text-accent-blue border border-accent-blue/35'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          <Terminal size={13} />
          <span>Output</span>
          {!isOA && activeState.lastRunVerdict && (
            <span
              className={`w-2 h-2 rounded-full ${
                activeState.lastRunVerdict === 'Accepted' ? 'bg-accent-green' : 'bg-accent-red'
              }`}
            />
          )}
        </button>
      </div>

      {submitError && (
        <div className="bg-accent-red/12 border-b border-accent-red/30 px-4 py-2 text-xs text-accent-red flex items-center gap-2 shrink-0">
          <ShieldAlert size={14} />
          {submitError}
        </div>
      )}

      {/* Main Split Pane */}
      <div className="flex flex-col lg:grid lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
        {/* Left: Problem Prompt + Locked Guards */}
        <div
          className={`${
            mobileTab === 'problem' ? 'flex flex-col flex-1' : 'hidden'
          } lg:block lg:col-span-5 lg:border-r border-line overflow-y-auto p-4 sm:p-5 pb-safe space-y-5 bg-bg-primary`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-geist font-bold text-foreground-muted">
                Problem {activeIdx + 1} of {problems.length}
              </span>
              <DifficultyBadge difficulty={activeProblem.difficulty} />
              <span className="text-[11px] font-geist text-foreground-muted">
                ~{activeProblem.estimatedMinutes}m target
              </span>
            </div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              {activeProblem.title}
            </h1>
          </div>

          {activeProblem.description && (
            <div className="text-sm text-foreground-muted leading-relaxed">
              <MarkdownContent content={activeProblem.description} />
            </div>
          )}

          {activeProblem.whatShouldHappen && activeProblem.whatShouldHappen.length > 0 && (
            <div className="rounded-xl border border-line bg-surface-muted/30 p-4 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                Requirements
              </div>
              <ul className="space-y-1.5 text-xs text-foreground-muted list-disc pl-4">
                {activeProblem.whatShouldHappen.map((item, i) => (
                  <li key={i}>{typeof item === 'string' ? item : item.text}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Visible Sample Test Cases */}
          {activeProblem.tests && activeProblem.tests.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                Sample Cases ({activeProblem.tests.length} visible ·{' '}
                {(activeProblem.totalTestCount ?? activeProblem.tests.length) -
                  activeProblem.tests.length}{' '}
                hidden)
              </div>
              <div className="space-y-2">
                {activeProblem.tests.slice(0, 4).map((tc, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-line bg-bg-secondary/70 p-3 font-geist text-xs space-y-1"
                  >
                    <div className="text-foreground-muted">
                      <span className="text-text-tertiary">Input: </span>
                      <code className="text-foreground">{formatValue(tc.input)}</code>
                    </div>
                    <div className="text-foreground-muted">
                      <span className="text-text-tertiary">Expected: </span>
                      <code className="text-accent-green">{formatValue(tc.expected)}</code>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Locked Interview Guards Box */}
          <div className="rounded-2xl border border-accent-amber/25 bg-accent-amber/[0.05] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-accent-amber font-geist uppercase tracking-wider">
              <Lock size={13} />
              Strict Interview Guards Enforced
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-geist text-foreground-muted">
              <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5 opacity-75">
                <Lightbulb size={12} /> Hints Locked
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5 opacity-75">
                <Sparkles size={12} /> Skeleton Locked
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5 opacity-75">
                <BookOpen size={12} /> Solution Locked
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5 opacity-75">
                <ShieldAlert size={12} /> Mentor Locked
              </div>
            </div>
            {isOA && (
              <p className="text-[11px] text-accent-purple flex items-center gap-1.5 pt-1">
                <EyeOff size={12} />
                OA Mode: All test pass/fail verdicts stay hidden until final submit.
              </p>
            )}
          </div>
        </div>

        {/* Right: Code Editor + Output / Custom Cases */}
        <div
          className={`${
            mobileTab !== 'problem' ? 'flex flex-1' : 'hidden'
          } lg:flex lg:col-span-7 flex-col min-h-0 bg-bg-primary`}
        >
          {/* Editor Toolbar */}
          <div
            className={`${
              isMobile && mobileTab === 'output' ? 'hidden' : 'flex'
            } flex-wrap items-center justify-between gap-2 border-b border-line bg-bg-secondary/70 px-3 sm:px-4 ${
              isMobile && keyboardOpen ? 'py-1' : 'py-2'
            } shrink-0`}
          >
            <div className="flex items-center gap-2 text-xs font-geist text-foreground-muted min-w-0">
              <span className="font-semibold text-foreground truncate">{activeProblem.functionName}()</span>
              <span className="hidden sm:inline">· JavaScript</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar max-lg:[&>button]:min-h-11 max-lg:[&>button]:shrink-0">
              {isMobile && (
                <Button
                  size="sm"
                  onClick={() => setRichEditor(!richEditor)}
                  variant={richEditor ? 'primary' : 'secondary'}
                  aria-pressed={richEditor}
                  title="Toggle Monaco desktop editor"
                >
                  Monaco
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  (useMobileCodeMirror ? mobileEditorRef.current : editorRef.current)?.format()
                }
                title="Format code"
              >
                <AlignLeft size={13} />
                <span className="hidden sm:inline">Format</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetCode}
                title="Reset to starter code"
              >
                <RotateCcw size={13} />
                <span className="hidden sm:inline">Reset</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsSettingsOpen(true)}
                title="Editor Settings"
                aria-label="Editor Settings"
              >
                <Settings size={13} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                isLoading={isRunning}
                onClick={() => void handleRunTests()}
              >
                <Play size={13} />
                {isOA ? (isMobile ? 'Execute' : 'Execute (Hidden Verdicts)') : 'Run Tests'}
              </Button>
            </div>
          </div>

          {/* Code Editor */}
          <div
            className={`${
              isMobile && mobileTab === 'output' ? 'hidden' : 'flex flex-col flex-1'
            } min-h-0 lg:min-h-[260px] overflow-hidden`}
          >
            {useMobileCodeMirror ? (
              <>
                <Suspense
                  fallback={
                    <div className="flex-1 w-full h-full bg-[#050505] flex items-center justify-center">
                      <span className="text-text-tertiary text-xs font-geist uppercase tracking-widest animate-pulse">
                        Loading mobile editor…
                      </span>
                    </div>
                  }
                >
                  <MobileCodeEditor
                    ref={mobileEditorRef}
                    value={activeState.code}
                    onChange={handleCodeChange}
                  />
                </Suspense>
                <MobileCodeToolbar
                  editorRef={mobileEditorRef}
                  onRun={() => void handleRunTests()}
                  isRunning={isRunning}
                />
              </>
            ) : (
              <CodeEditor
                ref={editorRef}
                value={activeState.code}
                onChange={handleCodeChange}
              />
            )}
          </div>

          {/* Bottom Output & Custom Edge-Case Tester */}
          <div
            className={`${
              isMobile
                ? mobileTab === 'output'
                  ? 'flex-1 overflow-y-auto'
                  : 'hidden'
                : 'h-[230px] overflow-y-auto shrink-0'
            } border-t border-line bg-bg-secondary/80 p-4 pb-safe space-y-3`}
          >
            {isOA ? (
              <div className="rounded-xl border border-accent-purple/30 bg-accent-purple/[0.07] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-accent-purple font-geist uppercase tracking-wider">
                  <EyeOff size={14} />
                  OA Mode — Test Results Hidden Until Submit
                </div>
                <p className="text-xs text-foreground-muted">
                  {activeState.oaRunAck ??
                    'Use "Execute (Hidden Verdicts)" to checkpoint your code and dry-run manually. Full visible + hidden test grading runs on Finish & Grade.'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                    Visible Test Output
                  </span>
                  {activeState.lastRunVerdict && (
                    <span
                      className={`text-xs font-bold font-geist ${
                        activeState.lastRunVerdict === 'Accepted'
                          ? 'text-accent-green'
                          : 'text-accent-red'
                      }`}
                    >
                      {activeState.lastRunVerdict}
                    </span>
                  )}
                </div>

                {activeState.lastRunResults ? (
                  <div className="space-y-1.5">
                    {activeState.lastRunResults.map((r, i) => (
                      <div
                        key={i}
                        className={`rounded-lg border px-3 py-2 text-xs font-geist flex items-start justify-between gap-2 ${
                          r.passed
                            ? 'border-accent-green/25 bg-accent-green/[0.06]'
                            : 'border-accent-red/25 bg-accent-red/[0.06]'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            {r.passed ? (
                              <CheckCircle2 size={13} className="text-accent-green shrink-0" />
                            ) : (
                              <XCircle size={13} className="text-accent-red shrink-0" />
                            )}
                            <span className="font-semibold text-foreground">Case {i + 1}</span>
                            <span className="text-foreground-muted truncate">
                              in: {formatValue(r.input)}
                            </span>
                          </div>
                          {!r.passed && (
                            <div className="text-[11px] text-foreground-muted pl-5">
                              {r.error ? (
                                <span className="text-accent-red">{r.error}</span>
                              ) : (
                                <>
                                  Expected{' '}
                                  <span className="text-accent-green">
                                    {formatValue(r.expected)}
                                  </span>{' '}
                                  · Got{' '}
                                  <span className="text-accent-red">{formatValue(r.actual)}</span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-foreground-muted shrink-0 tnum">
                          {r.durationMs.toFixed(1)}ms
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-foreground-muted">
                    Click &ldquo;Run Tests&rdquo; to execute against visible sample cases and any custom edge cases you add below.
                  </p>
                )}

                {/* Custom Edge Case Adder (counts toward Edge-Case Rigor!) */}
                <div className="pt-2 border-t border-line space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                      Custom Edge Cases ({activeState.customCases.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={customInputRaw}
                      onChange={(e) => setCustomInputRaw(e.target.value)}
                      placeholder="Input args JSON, e.g. [[], 0]"
                      className="flex-1 min-w-[160px] max-lg:min-h-11 rounded-lg border border-line bg-bg-primary px-2.5 py-1 text-xs font-geist text-foreground outline-none focus:border-accent-blue"
                    />
                    <input
                      type="text"
                      value={customExpectedRaw}
                      onChange={(e) => setCustomExpectedRaw(e.target.value)}
                      placeholder="Expected JSON, e.g. []"
                      className="flex-1 min-w-[120px] max-lg:min-h-11 rounded-lg border border-line bg-bg-primary px-2.5 py-1 text-xs font-geist text-foreground outline-none focus:border-accent-blue"
                    />
                    <Button variant="secondary" size="sm" onClick={handleAddCustomCase} className="max-lg:min-h-11">
                      <Plus size={12} /> Add
                    </Button>
                  </div>
                  {customCaseError && (
                    <p className="text-[11px] text-accent-red">{customCaseError}</p>
                  )}
                  {activeState.customCases.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeState.customCases.map((c, idx) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-geist text-foreground-muted"
                        >
                          Custom #{idx + 1}: {c.inputRaw} → {c.expectedRaw}
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomCase(c.id)}
                            className="text-foreground-muted hover:text-accent-red cursor-pointer"
                            aria-label="Remove custom test case"
                          >
                            <Trash2 size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <EditorSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Confirm Final Submit Modal */}
      <Modal
        isOpen={confirmSubmitOpen}
        title="Finish & Grade Session?"
        message={`Submitting will run the full visible + hidden test suite across all ${problems.length} problem${problems.length > 1 ? 's' : ''}, lock your final score, and generate your FAANG Interview Scorecard.`}
        confirmLabel="Submit & Grade"
        cancelLabel="Keep Working"
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => void finalizeSession('submitted')}
      />
    </div>
  )
}
