import { useLocalText } from '@/hooks/useLocalText'
import React, { useState, useCallback, useEffect, useRef, useMemo, Suspense, lazy } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import confetti from 'canvas-confetti'
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Zap,
  FileText,
  Lightbulb,
  Table2,
  Code2,
  BookOpen,
  RotateCcw,
  Play,
  CheckCircle2,
  History,
  Copy,
  Check,
  AlignLeft,
  StickyNote,
  Sparkles,
  Clock,
  Timer,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  Lock,
  Layers,
  ArrowRight,
  Bot,
  Bug,
  GitCompare,
  Settings,
  FlaskConical,
} from 'lucide-react'
import type { Problem, TestCase, LogicStep } from '@/types/problem'
import { useProgressStore } from '@/store/useProgressStore'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'
import { usePanelResize } from '@/hooks/usePanelResize'
import { useVerticalResize } from '@/hooks/useVerticalResize'
import { usePatternArticles } from '@/hooks/usePatternArticles'
import { useCodingTelemetry, extractErrorType } from '@/hooks/useCodingTelemetry'
import { useMobileViewport } from '@/hooks/useMobileViewport'
import type { SolveRetentionSummary } from '@/hooks/useSubmissions'
import { formatSolveDuration, formatDurationDelta } from '@/utils/formatDuration'
import { fetchWithRetry } from '@/utils/apiClient'
import { runTests, type TestResult, type Verdict } from '@/runner/executor'
import { generateFuzzSuite } from '@/runner/fuzzer'
import {
  runStressTest,
  type StressCounterexample,
  type StressTestReport,
} from '@/runner/stressRunner'
import { getActiveMockSessionApi } from '@/hooks/useMockSessions'
import { CodeEditor, type CodeEditorHandle } from '@/components/editor/CodeEditor'
import { EditorSettingsModal } from '@/components/editor/EditorSettingsModal'
import type { MobileCodeEditorHandle } from '@/components/editor/MobileCodeEditor'
import { MobileCodeToolbar } from '@/components/editor/MobileCodeToolbar'

const MobileCodeEditor = lazy(() => import('@/components/editor/MobileCodeEditor'))
import { ResultsPanel } from '@/components/editor/ResultsPanel'
import { StressTestPanel } from '@/components/editor/StressTestPanel'
import { useEditorSettingsStore } from '@/store/useEditorSettingsStore'
import { SubmissionsPanel } from '@/components/problems/SubmissionsPanel'
import { NotesPanel } from '@/components/problems/NotesPanel'
import { SocraticAIPanel } from '@/components/problems/SocraticAIPanel'
import { ProgressiveHintsPanel } from '@/components/problems/ProgressiveHintsPanel'
import { PostAttemptReviewPanel } from '@/components/problems/PostAttemptReviewPanel'
import { JsMentorModal } from '@/components/editor/JsMentorModal'
import { useProblemNote } from '@/hooks/useProblemNote'
import { Button } from '@/components/ui/Button'
import { Glow } from '@/components/ui/Glow'
import { RunTimingGraph } from '@/components/problems/RunTimingGraph'
import { TraceTable } from '@/components/problems/TraceTable'
import { SkeletonHint } from '@/components/problems/SkeletonHint'
import { SolutionPanel } from '@/components/problems/SolutionPanel'
import { ModeContractCard, ModeSelectorBar } from '@/components/problems/ModeSelectorContract'
import {
  OUTSIDE_HELP_SOURCE_OPTIONS,
  canUseFeatureInMode,
  getModeContract,
  guardKeyboardShortcut,
  isCorePracticeMode,
  resolveCorePracticeMode,
  type CorePracticeMode,
} from '@/utils/practiceModes'
import { RelatedArticles } from '@/components/insights/RelatedArticles'
import { RecallDiffPanel } from '@/components/review/RecallDiffPanel'
import { ComplexityQuizModal } from '@/components/problems/ComplexityQuizModal'
import {
  formatComplexityDisplay,
  gradeComplexityLocal,
  type ComplexityGradeResult,
} from '@/utils/complexity'
import { Modal } from '@/components/ui/Modal'
import { Divider } from '@/components/ui/Divider'
import { MarkdownContent } from '@/components/ui/MarkdownContent'
import { DifficultyBadge, CompanyBadge, TypeBadge } from '@/components/ui/Badge'
import { computeLineDiffStats } from '@/utils/debugDiff'

const selectIncrementAttempts = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.incrementAttempts
const selectSolvedProblems = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.solvedProblems

const formatInlineCode = (text: string): React.ReactNode => {
  if (!text) return null
  const parts = text.split(/(`[^`]*`)/g)
  return parts.map((part, index) => {
    if (part.startsWith('`')) {
      return (
        <code key={index} className="px-1.5 py-0.5 rounded bg-white/[0.04] text-accent-amber font-geist text-[11px] border border-white/5">
          {part.replace(/^`|`$/g, '')}
        </code>
      )
    }
    return <span key={index}>{part}</span>
  })
}

interface FollowUpSubmitSuite {
  readonly tests: readonly TestCase[]
  readonly functionName?: string
  readonly testRunnerWrapper?: string
}

interface SubmitTestsPayload {
  readonly tests: readonly TestCase[]
  readonly testRunnerWrapper?: string
  readonly followUpTests?: readonly FollowUpSubmitSuite[]
}

const ALLOW_CLIENT_SUBMIT_FALLBACK =
  import.meta.env.VITE_ALLOW_CLIENT_SUBMIT_FALLBACK === 'true'

const evaluateOnServer = async (
  problemId: string,
  payload: { code: string; followUpIndex?: number; mode?: 'submit' | 'oa' | 'mock_interview' },
): Promise<Awaited<ReturnType<typeof runTests>>> => {
  const response = await fetchWithRetry(
    `/api/problems/${encodeURIComponent(problemId)}/evaluate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { retries: 1 },
  )
  if (!response.ok) throw new Error(`Server evaluation failed (${response.status})`)
  const { data } = (await response.json()) as {
    success: boolean
    data: Awaited<ReturnType<typeof runTests>>
  }
  return data
}

const fetchFullTests = async (problemId: string): Promise<SubmitTestsPayload> => {
  const response = await fetchWithRetry(`/api/problems/${encodeURIComponent(problemId)}/submit-tests`)
  if (!response.ok) throw new Error(`Failed to fetch submit tests: ${response.status}`)
  const { data } = (await response.json()) as {
    success: boolean
    data: {
      tests: TestCase[]
      testRunnerWrapper?: string
      followUpTests?: FollowUpSubmitSuite[]
    }
  }
  return {
    tests: data.tests,
    testRunnerWrapper: data.testRunnerWrapper,
    followUpTests: data.followUpTests,
  }
}

const formatTimer = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const toServerVerdict = (verdict: Verdict): string => {
  if (verdict === 'Accepted') return 'accepted'
  if (verdict === 'Wrong Answer') return 'wrong-answer'
  if (verdict === 'Time Limit Exceeded') return 'time-limit-exceeded'
  if (verdict === 'Memory Limit Exceeded') return 'memory-limit-exceeded'
  return 'error'
}

const newSubmissionId = (): string => {
  const bytes = window.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

const MIN_LOADING_MS = 500

interface PendingSubmission {
  problemId: string
  code: string
  recall: boolean
  execution?: Awaited<ReturnType<typeof runTests>>
  body: string
}

interface CodingProblemViewProps {
  readonly problem: Problem
  readonly nextId: string | null
  readonly prevId: string | null
  readonly isMockSession?: boolean
}

export const CodingProblemView = ({
  problem,
  nextId,
  isMockSession = false,
}: CodingProblemViewProps): React.JSX.Element => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const modeParam = searchParams.get('mode')
  const isRecallMode = modeParam === 'recall'
  const isTimedMockParam = modeParam === 'mock' || modeParam === 'oa'
  const activeCoreMode: CorePracticeMode = resolveCorePracticeMode(modeParam)
  const modeContract = useMemo(() => getModeContract(activeCoreMode), [activeCoreMode])
  const telemetryMode: CorePracticeMode | 'recall' = isRecallMode ? 'recall' : activeCoreMode
  const isDebugMode = problem.type === 'debug'
  const editorRef = useRef<CodeEditorHandle>(null)
  const mobileEditorRef = useRef<MobileCodeEditorHandle>(null)
  const pendingSubmission = useRef<PendingSubmission | null>(null)
  const fullTestsCacheRef = useRef<{ problemId: string; payload: SubmitTestsPayload } | null>(null)
  const draftModeKey = isRecallMode ? 'recall' : activeCoreMode
  const { value: draft, save: saveDraft, saveFailed } = useLocalText(
    `js-trainer-draft:${draftModeKey}:${problem.id}`,
  )
  const [contractAcceptedForMode, setContractAcceptedForMode] = useState<string | null>(() =>
    isCorePracticeMode(modeParam) ? null : activeCoreMode,
  )
  const [blockedShortcutMsg, setBlockedShortcutMsg] = useState<string | null>(null)
  const [isSwitchModeModalOpen, setIsSwitchModeModalOpen] = useState(false)
  const [outsideHelpSources, setOutsideHelpSources] = useState<string[]>([])
  const [results, setResults] = useState<readonly TestResult[] | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isStressTesting, setIsStressTesting] = useState(false)
  const [stressReport, setStressReport] = useState<StressTestReport | null>(null)
  const [hasActiveMockSession, setHasActiveMockSession] = useState(false)
  const isStressLocked = Boolean(isMockSession || isTimedMockParam || hasActiveMockSession)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [submissionsRefreshKey, setSubmissionsRefreshKey] = useState(0)
  const [lastSubmissionId, setLastSubmissionId] = useState<string | null>(null)
  const [reflectionConfidence, setReflectionConfidence] = useState<'shaky' | 'solid' | 'mastered' | null>(null)
  const [reflectionApproach, setReflectionApproach] = useState<'optimal' | 'brute-force' | 'needed-hint' | null>(null)
  const [reflectionSaved, setReflectionSaved] = useState(false)
  const [isComplexityModalOpen, setIsComplexityModalOpen] = useState(false)
  const [isGradingComplexity, setIsGradingComplexity] = useState(false)
  const [complexityGrade, setComplexityGrade] = useState<ComplexityGradeResult | null>(null)
  const [hasAttempted, setHasAttempted] = useState(false)
  const [hasRecordedSubmission, setHasRecordedSubmission] = useState(false)
  const [firstHintLevel, setFirstHintLevel] = useState<1 | 2 | 3 | 4 | 5 | null>(null)
  const [firstHintAt, setFirstHintAt] = useState<string | null>(null)
  const [revealedHintLevels, setRevealedHintLevels] = useState<Array<1 | 2 | 3 | 4 | 5>>([])
  const [independentAttemptSealedAt, setIndependentAttemptSealedAt] = useState<string | null>(null)
  const [executionError, setExecutionError] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [lastAction, setLastAction] = useState<'run' | 'submit' | null>(null)
  const [executionTimeMs, setExecutionTimeMs] = useState<number | undefined>(undefined)
  const [memoryUsageMb, setMemoryUsageMb] = useState<number | undefined>(undefined)
  const [beatsRuntime, setBeatsRuntime] = useState<number | undefined>(undefined)
  const [beatsMemory, setBeatsMemory] = useState<number | undefined>(undefined)
  const [lastSolveDurationMs, setLastSolveDurationMs] = useState<number | undefined>(undefined)
  const [lastRetentionComparison, setLastRetentionComparison] = useState<SolveRetentionSummary | null>(null)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)
  const [isMentorOpen, setIsMentorOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const mentorFeaturesEnabled = useEditorSettingsStore((s) => s.mentorFeatures)
  const [focusRequested, setIsFocusMode] = useState(false)
  const [activeLeftTab, setActiveLeftTab] = useState<'description' | 'thinking' | 'simulation' | 'solution' | 'articles' | 'submissions' | 'notes' | 'ai'>('description')
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null)
  const [isRecallSuccess, setIsRecallSuccess] = useState(false)
  const [isGaveUp, setIsGaveUp] = useState(false)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const [testcases, setTestcases] = useState<readonly TestCase[]>(() =>
    problem.tests.filter((t) => !t.hidden),
  )
  const [activeCaseIndex, setActiveCaseIndex] = useState(0)
  const [activeBottomTab, setActiveBottomTab] = useState<'testcase' | 'result'>('testcase')
  const [diagnosedMetrics, setDiagnosedMetrics] = useState<{ seconds: number; diffLines: number } | null>(null)
  const confettiFired = useRef(false)

  const { isMobile, keyboardOpen, viewportHeight } = useMobileViewport()
  const [richEditor, setRichEditor] = useState(false)
  const isFocusMode = !isMobile && focusRequested
  const useMobileCodeMirror = isMobile && !richEditor
  const workspace = useRef<HTMLDivElement>(null)
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'results'>('problem')

  useEffect(() => {
    const scale = window.visualViewport?.scale ?? 1
    if (isMobile && scale === 1) {
      workspace.current?.style.setProperty('--workspace-height', `${viewportHeight}px`)
    } else {
      workspace.current?.style.removeProperty('--workspace-height')
    }
  }, [isMobile, viewportHeight])

  const getActiveEditor = useCallback(
    (): CodeEditorHandle | null =>
      useMobileCodeMirror ? mobileEditorRef.current : editorRef.current,
    [useMobileCodeMirror],
  )

  const isAccepted = !isSubmitting && lastAction === 'submit' && verdict === 'Accepted'

  const { hasNote } = useProblemNote(problem.id)
  const { articles: relatedArticles, isLoading: isLoadingArticles } = usePatternArticles(problem.patternTag)
  const incrementAttempts = useProgressStore(selectIncrementAttempts)
  const completeRecall = useProgressStore((state) => state.completeRecall)
  const skipRecall = useProgressStore((state) => state.skipRecall)
  const solvedProblems = useProgressStore(selectSolvedProblems)
  const progress = solvedProblems[problem.id]
  const isSolved = Boolean(progress?.solvedAt)
  const runTimings = progress?.runTimings ?? []
  const savedCode = progress?.acceptedCode
  const followUps = useMemo(
    () => (!isRecallMode && problem.followUps ? problem.followUps : []),
    [isRecallMode, problem.followUps],
  )
  const completedFollowUpSet = useMemo(
    () => new Set(progress?.completedFollowUps ?? []),
    [progress?.completedFollowUps],
  )
  const [activeStage, setActiveStage] = useState(0)
  const [unlockedStage, setUnlockedStage] = useState(() =>
    isSolved && followUps.length > 0 ? Math.min(followUps.length, completedFollowUpSet.size + 1) : 0,
  )
  const [showFollowUpHint, setShowFollowUpHint] = useState(false)
  const [showFollowUpSolution, setShowFollowUpSolution] = useState(false)
  const activeFollowUp = activeStage > 0 ? (followUps[activeStage - 1] ?? null) : null

  useEffect(() => {
    setActiveStage(0)
    setShowFollowUpHint(false)
    setShowFollowUpSolution(false)
    setDiagnosedMetrics(null)
    setStressReport(null)
    setTestcases(problem.tests.filter((t) => !t.hidden))
    setActiveCaseIndex(0)
    setUnlockedStage(
      isSolved && followUps.length > 0 ? Math.min(followUps.length, completedFollowUpSet.size + 1) : 0,
    )
    // Only reset stage when navigating to a different problem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem.id])

  useEffect(() => {
    let cancelled = false
    getActiveMockSessionApi()
      .then((active) => {
        if (!cancelled) {
          setHasActiveMockSession(active?.session.status === 'active')
        }
      })
      .catch(() => {
        if (!cancelled) setHasActiveMockSession(false)
      })
    return () => {
      cancelled = true
    }
  }, [problem.id])

  useEffect(() => {
    if (isSolved && followUps.length > 0) {
      const targetUnlocked = Math.min(followUps.length, completedFollowUpSet.size + 1)
      setUnlockedStage((prev) => Math.max(prev, targetUnlocked))
    }
  }, [isSolved, followUps.length, completedFollowUpSet.size])
  const {
    leftRatio,
    isDragging: isResizingHorizontal,
    containerRef,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    resetRatio,
    nudgeRatio,
  } = usePanelResize()

  const {
    height: terminalHeight,
    isDragging: isResizingVertical,
    containerRef: rightPaneRef,
    handleMouseDown: handleTerminalMouseDown,
    resetHeight,
    nudgeHeight,
  } = useVerticalResize()

  const code =
    draft ?? (modeContract.startsBlankEditable || isRecallMode ? '' : savedCode ?? problem.starterCode)
  const debugDiff = useMemo(
    () => (isDebugMode ? computeLineDiffStats(problem.starterCode, code) : null),
    [isDebugMode, problem.starterCode, code],
  )
  const telemetry = useCodingTelemetry(problem, telemetryMode, code)
  const editorIntellisense = useEditorSettingsStore((s) => s.intellisense)
  const setEditorIntellisense = useEditorSettingsStore((s) => s.setIntellisense)
  const showModeContract =
    !isRecallMode && !isMockSession && !isTimedMockParam && contractAcceptedForMode !== activeCoreMode

  const notifyBlockedFeature = useCallback((reason?: string) => {
    setBlockedShortcutMsg(reason ?? `Disabled in ${modeContract.label} mode.`)
  }, [modeContract.label])

  useEffect(() => {
    if (!blockedShortcutMsg) return
    const timer = window.setTimeout(() => setBlockedShortcutMsg(null), 3500)
    return () => window.clearTimeout(timer)
  }, [blockedShortcutMsg])

  // Force-close disallowed tabs and mentor modal when mode restricts them.
  useEffect(() => {
    if (!modeContract.allowMentor && isMentorOpen) {
      setIsMentorOpen(false)
    }
    const tabFeatureMap: Partial<Record<typeof activeLeftTab, Parameters<typeof canUseFeatureInMode>[1]>> = {
      thinking: 'thinking',
      simulation: 'simulation',
      solution: 'solution',
      notes: 'notes',
      ai: 'ai_coach',
    }
    const feature = tabFeatureMap[activeLeftTab]
    if (feature && !canUseFeatureInMode(activeCoreMode, feature).allowed) {
      setActiveLeftTab('description')
    }
  }, [activeCoreMode, activeLeftTab, isMentorOpen, modeContract.allowMentor])

  const handleSelectCoreMode = useCallback(
    (nextMode: CorePracticeMode) => {
      if (nextMode === activeCoreMode) return
      const nextParams = new URLSearchParams(searchParams)
      nextParams.set('mode', nextMode)
      setSearchParams(nextParams, { replace: true })
      setContractAcceptedForMode(null)
      setBlockedShortcutMsg(null)
    },
    [activeCoreMode, searchParams, setSearchParams],
  )

  const handleStartModeAttempt = useCallback(() => {
    setContractAcceptedForMode(activeCoreMode)
    telemetry.recordAutocompleteSetting(
      modeContract.allowOptionalAutocomplete ? editorIntellisense : false,
    )
    telemetry.recordContractAcknowledged()
  }, [activeCoreMode, editorIntellisense, modeContract.allowOptionalAutocomplete, telemetry])

  const handleConfirmSwitchToAssisted = useCallback(() => {
    telemetry.switchToAssistedPractice('practice')
    setIsSwitchModeModalOpen(false)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('mode', 'practice')
    setSearchParams(nextParams, { replace: true })
    setContractAcceptedForMode('practice')
  }, [searchParams, setSearchParams, telemetry])

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      telemetry.recordCodeChange(code, nextCode)
      saveDraft(nextCode)
    },
    [code, saveDraft, telemetry],
  )

  const handleLeftTabChange = useCallback(
    (tab: typeof activeLeftTab) => {
      const featureMap: Partial<Record<typeof activeLeftTab, Parameters<typeof canUseFeatureInMode>[1]>> = {
        thinking: 'thinking',
        simulation: 'simulation',
        solution: 'solution',
        notes: 'notes',
        ai: 'ai_coach',
      }
      const feature = featureMap[tab]
      if (feature) {
        const check = canUseFeatureInMode(activeCoreMode, feature)
        if (!check.allowed) {
          notifyBlockedFeature(check.reason)
          return
        }
      }
      setActiveLeftTab(tab)
      telemetry.recordTabChange(tab)
    },
    [activeCoreMode, notifyBlockedFeature, telemetry],
  )

  const handleCopyCode = useCallback(async () => {
    telemetry.recordCopy()
    try {
      await navigator.clipboard.writeText(code)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }, [code, telemetry])

  useEffect(() => {
    if (copyStatus === 'idle') return
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2500)
    return () => window.clearTimeout(timer)
  }, [copyStatus])

  const handleUpdateCaseInput = useCallback((index: number, newInput: unknown) => {
    setTestcases((prev) => {
      const next = [...prev]
      if (next[index]) {
        next[index] = { ...next[index], input: newInput, custom: true }
      }
      return next
    })
  }, [])

  const handleAddCustomCase = useCallback(() => {
    telemetry.recordCustomCaseAdded()
    const newCase: TestCase = {
      input: [],
      expected: undefined,
      custom: true,
    }
    setTestcases((prev) => {
      const updated = [...prev, newCase]
      setActiveCaseIndex(updated.length - 1)
      return updated
    })
  }, [setActiveCaseIndex, telemetry])

  const handleDeleteCase = useCallback((index: number) => {
    setTestcases((prev) => prev.filter((_, i) => i !== index))
    setActiveCaseIndex((prev) => Math.max(0, prev - 1))
  }, [setActiveCaseIndex])

  const handleSelectStage = useCallback(
    (stage: number) => {
      if (stage < 0 || stage > unlockedStage || stage > followUps.length) return
      setActiveStage(stage)
      setShowFollowUpHint(false)
      setShowFollowUpSolution(false)
      setResults(null)
      setStressReport(null)
      setVerdict(null)
      setExecutionError(null)
      setSyncError(null)
      setLastAction(null)
      setBeatsRuntime(undefined)
      setBeatsMemory(undefined)
      const stageTests =
        stage === 0
          ? problem.tests.filter((t) => !t.hidden)
          : (followUps[stage - 1]?.tests ?? []).filter((t) => !t.hidden)
      setTestcases(stageTests)
      setActiveCaseIndex(0)
      setActiveBottomTab('testcase')
      setActiveLeftTab('description')
    },
    [unlockedStage, followUps, problem.tests],
  )

  const handleResetTestcases = useCallback(() => {
    const stageTests =
      activeStage === 0
        ? problem.tests.filter((t) => !t.hidden)
        : (followUps[activeStage - 1]?.tests ?? []).filter((t) => !t.hidden)
    setTestcases(stageTests)
    setActiveCaseIndex(0)
  }, [activeStage, followUps, problem.tests, setActiveCaseIndex])

  const handleRun = useCallback(async (): Promise<void> => {
    if (isRunning || isSubmitting) return
    setIsRunning(true)
    setHasAttempted(true)
    setExecutionError(null)
    setVerdict(null)
    setLastAction('run')
    setActiveBottomTab('result')
    if (isMobile) {
      setMobileTab('results')
    }

    try {
      const start = Date.now()
      const targetFn = activeFollowUp?.functionName ?? problem.functionName
      const targetWrapper = activeFollowUp?.testRunnerWrapper ?? problem.testRunnerWrapper
      const execution = await runTests(code, targetFn, testcases, targetWrapper)
      const elapsed = Date.now() - start
      if (elapsed < MIN_LOADING_MS) await new Promise((r) => setTimeout(r, MIN_LOADING_MS - elapsed))

      setResults(execution.results)
      setVerdict(execution.verdict)
      setExecutionTimeMs(execution.executionTimeMs)
      setMemoryUsageMb(execution.memoryUsageMb)
      setBeatsRuntime(undefined)
      setBeatsMemory(undefined)

      telemetry.recordExecution('run', execution, code)
      if (activeStage === 0) {
        incrementAttempts(problem.id, execution.executionTimeMs, execution.memoryUsageMb, execution.memoryBytes, {
          title: problem.title,
          category: problem.category,
          difficulty: problem.difficulty,
          type: problem.type ?? 'coding',
        })
      }
    } catch {
      setResults(null)
      setExecutionError('Could not run the tests. Try running them again.')
    } finally {
      setIsRunning(false)
    }
  }, [problem, activeFollowUp, activeStage, code, testcases, isRunning, isSubmitting, isMobile, incrementAttempts, telemetry, setActiveBottomTab, setMobileTab])

  const handleStressTest = useCallback(async (): Promise<void> => {
    if (isRunning || isSubmitting || isStressTesting || isStressLocked) return
    setIsStressTesting(true)
    setHasAttempted(true)
    if (isMobile) {
      setMobileTab('results')
    }

    try {
      const referenceSolution = activeFollowUp?.solution ?? problem.solution
      const sourceTests = activeFollowUp ? activeFollowUp.tests : problem.tests
      const targetFn = activeFollowUp?.functionName ?? problem.functionName
      const targetWrapper = activeFollowUp?.testRunnerWrapper ?? problem.testRunnerWrapper

      const suite = generateFuzzSuite(sourceTests, Boolean(referenceSolution?.trim()))
      if (!suite.supported) {
        setStressReport({
          verdict: 'Unsupported',
          argSpecs: suite.argSpecs,
          totalEdgeCases: 0,
          passedEdgeCases: 0,
          totalStressCases: 0,
          passedStressCases: 0,
          skippedCases: 0,
          maxUserStressMs: 0,
          maxRefStressMs: 0,
          totalDurationMs: 0,
          smallestCounterexample: null,
          tleWarning: null,
          errorMessage: null,
          unsupportedReason: suite.reason,
        })
        return
      }

      const report = await runStressTest({
        userCode: code,
        referenceSolution,
        functionName: targetFn,
        cases: [...suite.edgeCases, ...suite.stressCases],
        argSpecs: suite.argSpecs,
        problemTestRunnerWrapper: targetWrapper,
      })
      setStressReport(report)
    } catch {
      setStressReport({
        verdict: 'Error',
        argSpecs: [],
        totalEdgeCases: 0,
        passedEdgeCases: 0,
        totalStressCases: 0,
        passedStressCases: 0,
        skippedCases: 0,
        maxUserStressMs: 0,
        maxRefStressMs: 0,
        totalDurationMs: 0,
        smallestCounterexample: null,
        tleWarning: null,
        errorMessage: 'Stress & Edge Test failed to execute. Please try again.',
      })
    } finally {
      setIsStressTesting(false)
    }
  }, [
    isRunning,
    isSubmitting,
    isStressTesting,
    isStressLocked,
    isMobile,
    activeFollowUp,
    problem,
    code,
  ])

  const handleAddCounterexample = useCallback(
    (counterexample: StressCounterexample) => {
      const newCase: TestCase = {
        input: counterexample.input,
        expected: counterexample.expected,
        label: counterexample.label,
        custom: true,
      }
      setTestcases((prev) => {
        const updated = [...prev, newCase]
        setActiveCaseIndex(updated.length - 1)
        return updated
      })
      setActiveBottomTab('testcase')
    },
    [],
  )

  const handleSaveReflection = useCallback(
    async (updates: {
      confidence?: 'shaky' | 'solid' | 'mastered'
      approach?: 'optimal' | 'brute-force' | 'needed-hint'
    }) => {
      if (updates.confidence) setReflectionConfidence(updates.confidence)
      if (updates.approach) setReflectionApproach(updates.approach)
      telemetry.recordReflection(updates)

      if (!lastSubmissionId) return
      try {
        const res = await fetchWithRetry(
          `/api/submissions/${encodeURIComponent(problem.id)}/${encodeURIComponent(lastSubmissionId)}/reflection`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
          },
          { retries: 1 },
        )
        if (res.ok) setReflectionSaved(true)
      } catch {
        // Session telemetry already captured it
      }
    },
    [lastSubmissionId, problem.id, telemetry],
  )

  const handleGradeComplexity = useCallback(
    async (selectedTime: string, selectedSpace: string) => {
      setIsGradingComplexity(true)
      try {
        let gradeResult: ComplexityGradeResult | null = null

        if (lastSubmissionId) {
          try {
            const res = await fetchWithRetry(
              `/api/submissions/${encodeURIComponent(problem.id)}/${encodeURIComponent(lastSubmissionId)}/complexity`,
              {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  selectedTimeComplexity: selectedTime,
                  selectedSpaceComplexity: selectedSpace,
                }),
              },
              { retries: 1 },
            )
            if (res.ok) {
              const json = (await res.json()) as {
                data?: {
                  grade?: ComplexityGradeResult
                  progress?: Parameters<ReturnType<typeof useProgressStore.getState>['applyServerProgress']>[0]
                }
              }
              if (json.data?.grade) {
                gradeResult = json.data.grade
              }
              if (json.data?.progress) {
                useProgressStore.getState().applyServerProgress(json.data.progress)
              }
            }
          } catch {
            // Fall back to local grading if network request fails
          }
        }

        if (!gradeResult) {
          gradeResult = gradeComplexityLocal({
            selectedTime,
            selectedSpace,
            optimalTime: problem.optimalTimeComplexity ?? 'O(n)',
            optimalSpace: problem.optimalSpaceComplexity ?? 'O(1)',
            explanation: problem.complexityExplanation,
          })
        }

        setComplexityGrade(gradeResult)
        telemetry.recordComplexity({
          selectedTimeComplexity: gradeResult.selectedTime,
          selectedSpaceComplexity: gradeResult.selectedSpace,
          timeComplexityCorrect: gradeResult.timeCorrect,
          spaceComplexityCorrect: gradeResult.spaceCorrect,
          complexityCorrect: gradeResult.bothCorrect,
        })
      } finally {
        setIsGradingComplexity(false)
      }
    },
    [
      lastSubmissionId,
      problem.id,
      problem.optimalTimeComplexity,
      problem.optimalSpaceComplexity,
      problem.complexityExplanation,
      telemetry,
    ],
  )

  const handleSubmit = useCallback(async (): Promise<void> => {
    if (isRunning || isSubmitting) return
    setIsSubmitting(true)
    setHasAttempted(true)
    setHasRecordedSubmission(true)
    setExecutionError(null)
    setSyncError(null)
    setLastAction('submit')
    setActiveBottomTab('result')
    if (isMobile) {
      setMobileTab('results')
    }

    // Follow-up stage (Part 2+) submission: evaluated strictly on the server so hidden tests never leak
    if (activeStage > 0 && activeFollowUp) {
      const followUpIndex = activeStage - 1
      try {
        setVerdict(null)
        const start = Date.now()
        let execution: Awaited<ReturnType<typeof runTests>>

        if (ALLOW_CLIENT_SUBMIT_FALLBACK) {
          const submitPayload =
            fullTestsCacheRef.current?.problemId === problem.id
              ? fullTestsCacheRef.current.payload
              : await fetchFullTests(problem.id)
          fullTestsCacheRef.current = { problemId: problem.id, payload: submitPayload }

          const suite = submitPayload.followUpTests?.[followUpIndex]
          const targetTests = suite?.tests ?? activeFollowUp.tests
          const targetFn = suite?.functionName ?? activeFollowUp.functionName ?? problem.functionName
          const targetWrapper =
            suite?.testRunnerWrapper ?? activeFollowUp.testRunnerWrapper ?? problem.testRunnerWrapper
          execution = await runTests(code, targetFn, targetTests, targetWrapper)
        } else {
          execution = await evaluateOnServer(problem.id, {
            code,
            followUpIndex,
            mode: 'submit',
          })
        }

        const elapsed = Date.now() - start
        if (elapsed < MIN_LOADING_MS) await new Promise((r) => setTimeout(r, MIN_LOADING_MS - elapsed))

        const passed = execution.verdict === 'Accepted'
        setResults(execution.results)
        setVerdict(execution.verdict)
        setExecutionTimeMs(execution.executionTimeMs)
        setMemoryUsageMb(execution.memoryUsageMb)
        setBeatsRuntime(undefined)
        setBeatsMemory(undefined)

        telemetry.recordFollowUpExecution(passed)
        await useProgressStore
          .getState()
          .recordFollowUp(
            problem.id,
            followUpIndex,
            passed,
            execution.executionTimeMs,
            execution.memoryUsageMb,
          )

        if (passed) {
          if (activeStage < followUps.length) {
            setUnlockedStage((prev) => Math.max(prev, activeStage + 1))
          }
          if (useEditorSettingsStore.getState().celebrationAnimation) {
            confetti({ particleCount: 90, spread: 65, origin: { y: 0.6 } })
          }
        }
      } catch {
        setResults(null)
        setExecutionError('Could not run the follow-up test suite. Try submitting again.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    let submission = pendingSubmission.current
    try {
      const start = Date.now()
      if (!submission || submission.problemId !== problem.id || submission.code !== code || submission.recall !== isRecallMode) {
        setVerdict(null)
        const snap = telemetry.getSnapshotForSubmission()

        if (ALLOW_CLIENT_SUBMIT_FALLBACK) {
          const submitPayload =
            fullTestsCacheRef.current?.problemId === problem.id
              ? fullTestsCacheRef.current.payload
              : await fetchFullTests(problem.id)
          fullTestsCacheRef.current = { problemId: problem.id, payload: submitPayload }

          const execution = await runTests(
            code,
            problem.functionName,
            submitPayload.tests,
            submitPayload.testRunnerWrapper ?? problem.testRunnerWrapper,
          )
          const elapsed = Date.now() - start
          if (elapsed < MIN_LOADING_MS) await new Promise((r) => setTimeout(r, MIN_LOADING_MS - elapsed))

          telemetry.recordExecution('submit', execution, code)
          const passedTests = execution.results.filter((r) => r.passed).length
          const firstFailedTestIndex = execution.results.findIndex((r) => !r.passed)
          const firstErrorMessage = execution.results.find((r) => r.error)?.error ?? undefined

          setResults(execution.results)
          setVerdict(execution.verdict)
          setExecutionTimeMs(execution.executionTimeMs)
          setMemoryUsageMb(execution.memoryUsageMb)

          submission = {
            problemId: problem.id,
            code,
            recall: isRecallMode,
            execution,
            body: JSON.stringify({
              submissionId: window.crypto.randomUUID?.() ?? newSubmissionId(),
              sessionId: snap.sessionId,
              recall: isRecallMode,
              clientFallback: true,
              verdict: toServerVerdict(execution.verdict),
              code,
              executionTimeMs: execution.executionTimeMs,
              cpuTimeMs: execution.cpuTimeMs,
              memoryUsageMb: execution.memoryUsageMb,
              memoryBytes: execution.memoryBytes,
              passedTests,
              totalTests: execution.results.length,
              firstFailedTestIndex: firstFailedTestIndex >= 0 ? firstFailedTestIndex : null,
              errorType: extractErrorType(execution),
              errorMessage: firstErrorMessage ? firstErrorMessage.slice(0, 500) : undefined,
              codeLines: code.split('\n').length,
              codeChars: code.length,
              ...(isDebugMode && debugDiff ? { diffLines: debugDiff.changedLines } : {}),
              solveDurationMs: snap.solveDurationMs,
              ...(isDebugMode ? { timeToDiagnoseMs: snap.solveDurationMs } : {}),
              usedHint: snap.usedHint,
              viewedSolution: snap.viewedSolution,
              usedMentor: snap.usedMentor,
              practiceMode: snap.practiceMode,
              autocompleteEnabled: snap.autocompleteEnabled,
              pasteCount: snap.pasteCount,
              pasteCharsTotal: snap.pasteCharsTotal,
              declaredNoOutsideHelp: snap.declaredNoOutsideHelp,
              declaredExternalHelp: snap.declaredExternalHelp,
            }),
          }
        } else {
          // Server-verified submission: hidden tests & authoritative metrics run strictly on the server
          submission = {
            problemId: problem.id,
            code,
            recall: isRecallMode,
            body: JSON.stringify({
              submissionId: window.crypto.randomUUID?.() ?? newSubmissionId(),
              sessionId: snap.sessionId,
              recall: isRecallMode,
              code,
              codeLines: code.split('\n').length,
              codeChars: code.length,
              ...(isDebugMode && debugDiff ? { diffLines: debugDiff.changedLines } : {}),
              solveDurationMs: snap.solveDurationMs,
              ...(isDebugMode ? { timeToDiagnoseMs: snap.solveDurationMs } : {}),
              usedHint: snap.usedHint,
              viewedSolution: snap.viewedSolution,
              usedMentor: snap.usedMentor,
              practiceMode: snap.practiceMode,
              autocompleteEnabled: snap.autocompleteEnabled,
              pasteCount: snap.pasteCount,
              pasteCharsTotal: snap.pasteCharsTotal,
              declaredNoOutsideHelp: snap.declaredNoOutsideHelp,
              declaredExternalHelp: snap.declaredExternalHelp,
            }),
          }
        }
        pendingSubmission.current = submission
      }

      const response = await fetchWithRetry(
        `/api/submissions/${encodeURIComponent(problem.id)}`,
        {
          method: 'POST',
          keepalive: submission.body.length < 12000,
          headers: { 'Content-Type': 'application/json', 'X-JSM-Archive': '1' },
          body: submission.body,
        },
        { retries: 2 },
      )
      if (!response.ok) throw new Error(`Submission could not be saved (${response.status})`)
      const { data } = await response.json() as {
        data: {
          submissionId?: string
          verdict?: string
          executionTimeMs?: number
          memoryUsageMb?: number
          beatsRuntime?: number
          beatsMemory?: number
          solveDurationMs?: number
          retentionComparison?: SolveRetentionSummary
          evaluation?: Awaited<ReturnType<typeof runTests>>
          progress?: Parameters<ReturnType<typeof useProgressStore.getState>['applyServerProgress']>[0]
        }
      }

      if (!ALLOW_CLIENT_SUBMIT_FALLBACK) {
        const elapsed = Date.now() - start
        if (elapsed < MIN_LOADING_MS) await new Promise((r) => setTimeout(r, MIN_LOADING_MS - elapsed))
      }

      pendingSubmission.current = null
      setSyncError(null)
      setSubmissionsRefreshKey((k) => k + 1)
      if (data.submissionId) {
        setLastSubmissionId(data.submissionId)
        setReflectionConfidence(null)
        setReflectionApproach(null)
        setReflectionSaved(false)
      }

      const execution = data.evaluation ?? submission.execution
      if (execution) {
        if (!ALLOW_CLIENT_SUBMIT_FALLBACK) {
          telemetry.recordExecution('submit', execution, code)
        }
        setResults(execution.results)
        setVerdict(execution.verdict)
        setExecutionTimeMs(data.executionTimeMs ?? execution.executionTimeMs)
        setMemoryUsageMb(data.memoryUsageMb ?? execution.memoryUsageMb)
      } else {
        setExecutionTimeMs(data.executionTimeMs ?? 0)
        setMemoryUsageMb(data.memoryUsageMb ?? 0)
      }
      setBeatsRuntime(data.beatsRuntime ?? undefined)
      setBeatsMemory(data.beatsMemory ?? undefined)
      setLastSolveDurationMs(data.solveDurationMs)
      setLastRetentionComparison(data.retentionComparison ?? null)

      const isAccepted =
        execution ? execution.verdict === 'Accepted' : data.verdict === 'accepted'

      if (data.progress) {
        useProgressStore.getState().applyServerProgress(data.progress)
      } else if (!isAccepted || !isRecallMode) {
        await useProgressStore.getState().loadProgress()
      }

      if (isAccepted) {
        if (isDebugMode) {
          setDiagnosedMetrics((prev) =>
            prev ?? {
              seconds: telemetry.activeSeconds,
              diffLines: debugDiff?.changedLines ?? 0,
            },
          )
        }
        if (isRecallMode) {
          setIsRecallSuccess(true)
        } else {
          if (followUps.length > 0) {
            setUnlockedStage((prev) => Math.max(prev, 1))
            telemetry.recordFollowUpUnlocked()
          }
          setComplexityGrade(null)
          setIsComplexityModalOpen(true)
        }
        if (!confettiFired.current) {
          confettiFired.current = true
          if (useEditorSettingsStore.getState().celebrationAnimation) {
            confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } })
          }
        }
      }
    } catch {
      if (submission) {
        // Local execution succeeded, only server sync failed — keep results visible and allow 1-click retry!
        setSyncError('Executed locally, but failed to sync submission to server.')
      } else {
        setResults(null)
        setExecutionError('Could not fetch submit tests or run submission. Try submitting again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }, [problem, activeStage, activeFollowUp, followUps.length, code, isRunning, isSubmitting, isMobile, isRecallMode, isDebugMode, debugDiff, telemetry, setActiveBottomTab, setMobileTab])

  useKeyboardShortcut('Enter', handleSubmit)
  useKeyboardShortcut('Enter', handleRun, { ctrl: true, meta: true, shift: true })

  // Guard aid/completion keyboard shortcuts according to the active mode contract.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return
      const key = event.key.toLowerCase()
      const shortcutMap: Record<string, Parameters<typeof guardKeyboardShortcut>[1]> = {
        s: 'open_solution',
        h: 'open_skeleton',
        m: 'open_mentor',
        a: 'open_ai',
        '\\': 'trigger_ai_completion',
      }
      const shortcut = shortcutMap[key]
      if (!shortcut) return
      const guard = guardKeyboardShortcut(activeCoreMode, shortcut)
      if (!guard.allowed) {
        event.preventDefault()
        event.stopPropagation()
        notifyBlockedFeature(guard.blockedReason)
        return
      }
      if (shortcut === 'open_solution') {
        event.preventDefault()
        handleLeftTabChange('solution')
      } else if (shortcut === 'open_ai') {
        event.preventDefault()
        handleLeftTabChange('ai')
      } else if (shortcut === 'open_mentor' && mentorFeaturesEnabled) {
        event.preventDefault()
        telemetry.recordMentorOpen()
        setIsMentorOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true })
  }, [activeCoreMode, handleLeftTabChange, mentorFeaturesEnabled, notifyBlockedFeature, telemetry])

  const handleReset = useCallback((): void => {
    telemetry.recordReset()
    telemetry.resetAttemptTimer()
    saveDraft(modeContract.startsBlankEditable || isRecallMode ? '' : problem.starterCode)
    setIsResetModalOpen(false)
  }, [modeContract.startsBlankEditable, problem.starterCode, isRecallMode, saveDraft, telemetry, setIsResetModalOpen])

  const handleRecallComplete = useCallback(async () => {
    if (isGaveUp) {
      await skipRecall(problem.id)
    } else {
      await completeRecall(problem.id)
    }
    saveDraft(null)
    navigate('/review')
  }, [completeRecall, skipRecall, problem.id, navigate, isGaveUp, saveDraft])

  const handleStepClick = (step: string | LogicStep, index: number) => {
    const pattern = typeof step === 'object' ? step.pattern : undefined
    if (pattern) {
      setActiveStepIndex(index)
      getActiveEditor()?.highlightPattern(pattern)
    } else {
      setActiveStepIndex(null)
      getActiveEditor()?.clearHighlights()
    }
  }

  const sections = [
    { id: 'description', label: 'Problem', icon: <FileText size={13} /> },
    ...(!isRecallMode && modeContract.allowThinking && problem.whatShouldHappen?.length
      ? [{ id: 'thinking', label: 'Thinking', icon: <Lightbulb size={13} />, count: problem.whatShouldHappen.length }]
      : []),
    ...(!isRecallMode && modeContract.allowSimulation && problem.traceTable
      ? [{ id: 'simulation', label: 'Simulation', icon: <Table2 size={13} /> }]
      : []),
    ...(!isRecallMode && modeContract.allowSolution
      ? [{ id: 'solution', label: 'Solution', icon: <Code2 size={13} /> }]
      : []),
    ...(!isRecallMode ? [{ id: 'submissions', label: 'Submissions', icon: <History size={13} /> }] : []),
    ...(!isRecallMode && modeContract.allowNotes
      ? [{ id: 'notes', label: 'Notes', icon: <StickyNote size={13} />, hasIndicator: hasNote }]
      : []),
    ...(!isRecallMode && modeContract.allowAiCoach
      ? [{ id: 'ai', label: 'AI Coach', icon: <Bot size={13} /> }]
      : []),
    ...(relatedArticles.length > 0 && modeContract.allowDocs
      ? [{ id: 'articles', label: 'Articles', icon: <BookOpen size={13} />, count: relatedArticles.length }]
      : []),
  ]

  return (
    <div ref={workspace} className="flex flex-col h-[calc(var(--workspace-height,100dvh)-var(--app-header-height))] overflow-hidden bg-surface">
      {!isRecallMode && !isMockSession && (
        <ModeSelectorBar
          activeMode={activeCoreMode}
          onSelectMode={handleSelectCoreMode}
          onSwitchToAssisted={
            activeCoreMode === 'independent' || activeCoreMode === 'real_world'
              ? () => setIsSwitchModeModalOpen(true)
              : undefined
          }
          preservedAttemptSessionId={telemetry.preservedAttemptSessionId}
          blockedMessage={blockedShortcutMsg}
        />
      )}
      {showModeContract && (
        <ModeContractCard
          mode={activeCoreMode}
          autocompleteEnabled={editorIntellisense}
          onToggleAutocomplete={(enabled) => {
            setEditorIntellisense(enabled)
            telemetry.recordAutocompleteSetting(enabled)
          }}
          onSelectMode={handleSelectCoreMode}
          onStartAttempt={handleStartModeAttempt}
        />
      )}
      {/* Mobile Workspace Switcher */}
      <div className="flex lg:hidden items-center border-b border-line bg-surface-muted/80 backdrop-blur-md shrink-0 px-2.5 py-2 gap-1.5 z-20">
        <button
          type="button"
          aria-pressed={mobileTab === 'problem'}
          onClick={() => setMobileTab('problem')}
          className={`flex-1 min-h-11 rounded-full text-xs font-semibold font-geist uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === 'problem'
              ? 'bg-accent/15 text-accent border border-accent/35 shadow-glow-sm'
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
              ? 'bg-accent/15 text-accent border border-accent/35 shadow-glow-sm'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          <Code2 size={13} />
          <span>Code</span>
        </button>
        <button
          type="button"
          aria-pressed={mobileTab === 'results'}
          onClick={() => setMobileTab('results')}
          className={`flex-1 min-h-11 rounded-full text-xs font-semibold font-geist uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all relative cursor-pointer ${
            mobileTab === 'results'
              ? 'bg-accent/15 text-accent border border-accent/35 shadow-glow-sm'
              : 'text-foreground-muted hover:text-foreground border border-transparent'
          }`}
        >
          <Zap size={13} />
          <span>Results</span>
          {isRunning || isSubmitting ? (
            <span className="w-2 h-2 rounded-full bg-accent-blue animate-ping" />
          ) : verdict === 'Accepted' ? (
            <span className="w-2 h-2 rounded-full bg-accent-green shadow-[0_0_6px_var(--color-accent-green)]" />
          ) : verdict ? (
            <span className="w-2 h-2 rounded-full bg-accent-red shadow-[0_0_6px_var(--color-accent-red)]" />
          ) : null}
        </button>
      </div>

      {(isResizingHorizontal || isResizingVertical) && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 select-none ${
            isResizingHorizontal ? 'cursor-col-resize' : 'cursor-row-resize'
          }`}
        />
      )}

      <div
        ref={containerRef}
        className="flex flex-col lg:flex-row min-h-0 flex-1 overflow-hidden"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {!isFocusMode && (
          <div
            className={`flex-col min-h-0 min-w-0 border-r border-line relative bg-surface ${
              mobileTab === 'problem' ? 'flex flex-1 w-full' : 'hidden'
            } lg:flex lg:flex-none lg:shrink-0`}
            style={isMobile ? { width: '100%' } : { width: `${leftRatio}%` }}
          >
            {/* Left Panel Tabs Header */}
            <div className="flex items-center px-2.5 py-1.5 border-b border-line bg-surface-muted shrink-0 gap-1 overflow-x-auto no-scrollbar">
              {isMobile && (
                <select
                  aria-label="Problem section"
                  className="min-h-10 w-full rounded-md border border-line bg-surface-elevated px-3 text-sm text-foreground"
                  value={activeLeftTab}
                  onChange={event => handleLeftTabChange(event.target.value as typeof activeLeftTab)}
                >
                  {sections.map(tab => (
                    <option key={tab.id} value={tab.id} className="bg-surface-elevated text-foreground">
                      {tab.id === 'description' ? 'Description' : tab.label}
                    </option>
                  ))}
                </select>
              )}
              {!isMobile && sections.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleLeftTabChange(tab.id as typeof activeLeftTab)}
                  className={`px-2 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer border shrink-0 ${
                    activeLeftTab === tab.id
                      ? 'text-foreground border-line-strong bg-surface-elevated'
                      : 'text-foreground-muted border-transparent hover:text-foreground hover:bg-surface-elevated/60'
                  }`}
                >
                  <span className={activeLeftTab === tab.id ? 'text-accent' : ''}>{tab.icon}</span>
                  <span>{tab.label}</span>
                  {'hasIndicator' in tab && tab.hasIndicator && (
                    <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                  )}
                  {'count' in tab && tab.count !== undefined && (
                    <span className="text-[10px] px-1 rounded bg-surface border border-line text-foreground-muted tnum">{tab.count}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Left Panel Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-6">
              {activeLeftTab === 'description' && (
                <div className="flex flex-col gap-6">
                  {followUps.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 p-2 rounded-2xl border border-line bg-surface-muted/60">
                      <button
                        type="button"
                        onClick={() => handleSelectStage(0)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold font-geist uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer border ${
                          activeStage === 0
                            ? 'bg-accent/15 border-accent/40 text-accent shadow-glow-sm'
                            : 'bg-transparent border-transparent text-foreground-muted hover:text-foreground hover:bg-surface-elevated/50'
                        }`}
                      >
                        {isSolved ? <CheckCircle2 size={12} className="text-accent-green" /> : <Layers size={12} />}
                        <span>Part 1 · Core</span>
                      </button>
                      {followUps.map((_, idx) => {
                        const stageNum = idx + 1
                        const isStageUnlocked = stageNum <= unlockedStage
                        const isStagePassed = completedFollowUpSet.has(idx)
                        const isCurrent = activeStage === stageNum
                        return (
                          <button
                            key={stageNum}
                            type="button"
                            disabled={!isStageUnlocked}
                            onClick={() => handleSelectStage(stageNum)}
                            title={
                              isStageUnlocked
                                ? `Switch to Part ${stageNum + 1} Follow-Up (keeps your editor code)`
                                : 'Pass the previous part to unlock this interviewer follow-up'
                            }
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold font-geist uppercase tracking-wider flex items-center gap-1.5 transition-all border ${
                              !isStageUnlocked
                                ? 'opacity-50 cursor-not-allowed border-transparent text-foreground-muted'
                                : isCurrent
                                  ? 'bg-accent-amber/15 border-accent-amber/45 text-accent-amber shadow-[0_0_12px_rgba(245,158,11,0.2)] cursor-pointer'
                                  : 'bg-transparent border-transparent text-foreground-muted hover:text-foreground hover:bg-surface-elevated/50 cursor-pointer'
                            }`}
                          >
                            {isStagePassed ? (
                              <CheckCircle2 size={12} className="text-accent-green" />
                            ) : isStageUnlocked ? (
                              <Sparkles size={12} className="text-accent-amber" />
                            ) : (
                              <Lock size={11} />
                            )}
                            <span>Part {stageNum + 1} · Follow-Up</span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {activeFollowUp && (
                    <div className="rounded-2xl border border-accent-amber/35 bg-accent-amber/[0.05] p-5 flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.15em] font-geist bg-accent-amber/15 text-accent-amber border border-accent-amber/35">
                            <Sparkles size={11} />
                            Part {activeStage + 1} · Interviewer Escalation
                          </span>
                          {completedFollowUpSet.has(activeStage - 1) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-geist bg-accent-green/15 text-accent-green border border-accent-green/30">
                              <CheckCircle2 size={11} />
                              Cleared
                            </span>
                          )}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-surface-elevated/80 border border-line text-foreground-muted">
                          Target: {activeFollowUp.optimalComplexity}
                        </span>
                      </div>

                      <div className="text-sm text-foreground leading-relaxed">
                        {formatInlineCode(activeFollowUp.prompt)}
                      </div>

                      <p className="text-[11px] text-foreground-muted font-geist bg-surface-muted/70 border border-line rounded-xl px-3 py-2">
                        Your Part 1 code is preserved in the editor — extend it in place to pass the follow-up test suite.
                      </p>

                      {activeFollowUp.tests[0] && (
                        <div className="rounded-xl bg-surface-elevated/70 border border-line p-3.5 font-geist text-xs text-foreground-muted flex flex-col gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-tertiary">
                            Follow-Up Example Case
                          </span>
                          <div className="[overflow-wrap:anywhere]">
                            <span className="text-text-tertiary uppercase text-[9px] font-bold mr-2">Input:</span>
                            <span className="bg-white/[0.04] px-2 py-0.5 rounded border border-white/10 text-text-primary">
                              {JSON.stringify(activeFollowUp.tests[0].input)}
                            </span>
                          </div>
                          <div className="[overflow-wrap:anywhere]">
                            <span className="text-text-tertiary uppercase text-[9px] font-bold mr-2">Output:</span>
                            <span className="bg-white/[0.04] px-2 py-0.5 rounded border border-white/10 text-accent-green font-bold">
                              {JSON.stringify(activeFollowUp.tests[0].expected)}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowFollowUpHint((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold font-geist uppercase tracking-wider border border-accent-amber/30 bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 transition-colors cursor-pointer"
                        >
                          <Lightbulb size={12} />
                          <span>{showFollowUpHint ? 'Hide Hint' : 'Constraint Hint'}</span>
                          {showFollowUpHint ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>
                        {activeFollowUp.solution && (
                          <button
                            type="button"
                            onClick={() => setShowFollowUpSolution((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold font-geist uppercase tracking-wider border border-line bg-surface-elevated/60 text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
                          >
                            <Code2 size={12} />
                            <span>{showFollowUpSolution ? 'Hide Reference' : 'Reference Solution'}</span>
                          </button>
                        )}
                      </div>

                      {showFollowUpHint && (
                        <div className="rounded-xl border border-accent-amber/25 bg-black/30 p-3.5 text-xs text-foreground-muted leading-relaxed">
                          {formatInlineCode(activeFollowUp.constraintHint)}
                        </div>
                      )}

                      {showFollowUpSolution && activeFollowUp.solution && (
                        <pre className="rounded-xl border border-line bg-[#08090d] p-3.5 text-xs font-mono text-foreground overflow-x-auto leading-relaxed">
                          <code>{activeFollowUp.solution}</code>
                        </pre>
                      )}
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      {isDebugMode && <TypeBadge type="debug" />}
                      <DifficultyBadge difficulty={problem.difficulty} />
                      <span className="text-foreground-muted text-[10px] font-bold uppercase tracking-wider bg-surface-muted/70 px-2.5 py-0.5 rounded-full border border-line font-geist">
                        {problem.patternTag}
                      </span>
                      {isSolved && (
                        <span className="text-accent-green bg-accent-green/10 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-accent-green/25 font-geist flex items-center gap-1">
                          <CheckCircle2 size={12} /> Solved
                        </span>
                      )}
                    </div>
                    {problem.companies && problem.companies.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted/70 font-geist mr-0.5">
                          Asked at:
                        </span>
                        {problem.companies.map((slug) => (
                          <CompanyBadge
                            key={slug}
                            slug={slug}
                            onClick={() => navigate(`/problems?company=${encodeURIComponent(slug)}`)}
                          />
                        ))}
                      </div>
                    )}
                    <h1 className="font-display text-foreground text-2xl font-bold mb-4 tracking-tight">
                      {problem.title}
                    </h1>
                    <MarkdownContent content={problem.description} />

                    <div className="mt-6 glass-card rounded-2xl p-5 font-geist text-xs text-foreground-muted leading-relaxed">
                      <p className="text-text-tertiary mb-3 font-bold uppercase tracking-wider text-[10px]">Example Test Case</p>
                      {problem.tests[0] && (
                        <div className="flex flex-col gap-2.5 [overflow-wrap:anywhere]">
                          <div>
                            <span className="text-text-tertiary uppercase text-[9px] font-bold mr-2">Input:</span> 
                            <span className="[overflow-wrap:anywhere] bg-white/[0.04] px-2 py-1 rounded border border-white/10 font-geist text-text-primary">
                              {JSON.stringify(problem.tests[0].input)}
                            </span>
                          </div>
                          <div>
                            <span className="text-text-tertiary uppercase text-[9px] font-bold mr-2">Output:</span> 
                            <span className="[overflow-wrap:anywhere] bg-white/[0.04] px-2 py-1 rounded border border-white/10 text-accent-green font-bold font-geist">
                              {JSON.stringify(problem.tests[0].expected)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    <h2 className="text-xs font-bold uppercase tracking-[0.2em] font-geist text-text-tertiary">Performance Metrics</h2>
                    {runTimings.length > 0 ? (
                      <RunTimingGraph timings={runTimings} />
                    ) : (
                      <p className="text-xs text-text-tertiary font-geist">
                        Run your code to see timing history.
                      </p>
                    )}
                  </div>

                  {!isRecallMode && mentorFeaturesEnabled && modeContract.allowProgressiveHints && (
                    <div className="flex flex-col gap-3">
                      <ProgressiveHintsPanel
                        problemId={problem.id}
                        mode={activeCoreMode}
                        hasRecordedSubmission={hasRecordedSubmission}
                        explicitGiveUp={isGaveUp}
                        isSolved={isSolved}
                        sessionId={telemetry.sessionId}
                        elapsedMs={telemetry.activeSeconds * 1000}
                        firstHintLevel={firstHintLevel}
                        firstHintAt={firstHintAt}
                        revealedLevels={revealedHintLevels}
                        independentAttemptSealedAt={independentAttemptSealedAt}
                        onHintRevealed={(payload) => {
                          setFirstHintLevel(payload.firstHintLevel)
                          setFirstHintAt(payload.firstHintAt)
                          setRevealedHintLevels([...payload.revealedLevels])
                          if (payload.independentAttemptSealedAt) {
                            setIndependentAttemptSealedAt(payload.independentAttemptSealedAt)
                          }
                          telemetry.recordProgressiveHintReveal(payload)
                        }}
                        onExplicitGiveUp={() => {
                          setIsGaveUp(true)
                          setIndependentAttemptSealedAt((prev) => prev ?? new Date().toISOString())
                          telemetry.recordExplicitGiveUp()
                        }}
                      />
                    </div>
                  )}

                  {!isRecallMode && mentorFeaturesEnabled && modeContract.allowSkeletonHint && (
                    <div className="flex flex-col gap-3">
                      <h2 className="text-text-primary text-xs font-bold uppercase tracking-[0.2em] font-geist text-text-tertiary">Quick Skeleton Logic</h2>
                      <SkeletonHint hint={problem.skeletonHint} onReveal={telemetry.recordSkeletonHint} />
                    </div>
                  )}
                </div>
              )}

              {activeLeftTab === 'thinking' && !isRecallMode && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-text-primary text-sm font-bold uppercase tracking-[0.2em] font-geist">Logic Steps</h2>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-blue uppercase tracking-wider">
                      <Zap size={11} className="animate-pulse" /> Click step to inspect in code
                    </div>
                  </div>
                  <ol className="flex flex-col gap-3">
                    {problem.whatShouldHappen.map((step, stepIndex) => {
                      const isObject = typeof step === 'object'
                      const text = isObject ? step.text : step
                      const pattern = isObject ? step.pattern : undefined
                      const isActive = activeStepIndex === stepIndex

                      return (
                        <li 
                          key={stepIndex} 
                          onClick={() => handleStepClick(step, stepIndex)}
                          className={`
                            flex gap-3.5 text-sm text-text-secondary leading-relaxed bg-white/[0.02] p-4 rounded-xl border transition-all duration-200 group/step
                            ${pattern ? 'cursor-pointer hover:bg-accent-blue/[0.04]' : ''}
                            ${isActive ? 'border-accent-blue/40 bg-accent-blue/[0.06] shadow-[0_0_15px_-3px_rgba(59,130,246,0.3)] translate-x-1' : 'border-white/[0.05]'}
                          `}
                        >
                          <span className={`font-bold font-geist text-xs mt-0.5 transition-colors ${isActive ? 'text-accent-blue' : 'text-accent-blue opacity-50 group-hover/step:opacity-100'}`}>
                            {String(stepIndex + 1).padStart(2, '0')}
                          </span>
                          <span className={`flex-1 transition-colors ${isActive ? 'text-white font-medium' : ''}`}>
                            {formatInlineCode(text)}
                          </span>
                          {pattern && !isActive && (
                            <Zap size={13} className="text-text-tertiary opacity-0 group-hover/step:opacity-60 transition-opacity shrink-0 mt-0.5" />
                          )}
                        </li>
                      )
                    })}
                  </ol>

                  {mentorFeaturesEnabled && (
                    <>
                      <Divider className="opacity-20" />
                      <div className="flex flex-col gap-3">
                        <h2 className="text-text-primary text-xs font-bold uppercase tracking-[0.2em] font-geist text-text-tertiary">Skeleton Logic</h2>
                        <SkeletonHint hint={problem.skeletonHint} onReveal={telemetry.recordSkeletonHint} />
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeLeftTab === 'simulation' && !isRecallMode && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-text-primary text-sm font-bold uppercase tracking-[0.2em] font-geist">State Simulation</h2>
                    <span className="text-text-tertiary text-[10px] font-geist uppercase">Trace execution loops</span>
                  </div>
                  <TraceTable 
                    traceTable={problem.traceTable} 
                    onRowClick={() => getActiveEditor()?.highlightPattern('for \\(|while \\(|if \\(')}
                  />
                </div>
              )}

              {activeLeftTab === 'solution' && !isRecallMode && (
                <div className="flex flex-col gap-4">
                  <SolutionPanel
                    solution={problem.solution}
                    approaches={problem.approaches}
                    patternTag={problem.patternTag}
                    patternExplanation={problem.patternExplanation}
                    optimalTimeComplexity={problem.optimalTimeComplexity}
                    optimalSpaceComplexity={problem.optimalSpaceComplexity}
                    complexityExplanation={problem.complexityExplanation}
                    isSolved={isSolved}
                    hasAttempted={hasAttempted}
                    hasRecordedSubmission={hasRecordedSubmission}
                    hasExplicitlyGivenUp={isGaveUp}
                    onExplicitGiveUp={() => {
                      setIsGaveUp(true)
                      setIndependentAttemptSealedAt((prev) => prev ?? new Date().toISOString())
                      telemetry.recordExplicitGiveUp()
                    }}
                  />
                  <PostAttemptReviewPanel
                    problemId={problem.id}
                    mode={activeCoreMode}
                    code={code}
                    verdict={verdict}
                    passedTests={results?.filter((r) => r.passed).length}
                    totalTests={results?.length}
                    errorMessage={executionError}
                    firstHintLevel={firstHintLevel}
                    firstHintAt={firstHintAt}
                    revealedLevels={revealedHintLevels}
                    explicitGiveUp={isGaveUp}
                    independentAttemptSealedAt={independentAttemptSealedAt}
                  />
                </div>
              )}

              {activeLeftTab === 'submissions' && !isRecallMode && (
                <div className="flex flex-col gap-4">
                  <SubmissionsPanel
                    problemId={problem.id}
                    refreshKey={submissionsRefreshKey}
                    onLoadCode={value => {
                      saveDraft(value)
                      if (isMobile) setMobileTab('code')
                    }}
                  />
                </div>
              )}

              {activeLeftTab === 'notes' && !isRecallMode && (
                <div className="flex flex-col gap-4 flex-1 h-full min-h-[420px]">
                  <NotesPanel
                    problemId={problem.id}
                    problemTitle={problem.title}
                  />
                </div>
              )}

              {activeLeftTab === 'ai' && !isRecallMode && (
                <div className="flex flex-col gap-4 flex-1 min-h-0">
                  <SocraticAIPanel
                    problemId={problem.id}
                    problemTitle={problem.title}
                    problemDescription={problem.description}
                    patternTag={problem.patternTag}
                    difficulty={problem.difficulty}
                    optimalTimeComplexity={problem.optimalTimeComplexity}
                    optimalSpaceComplexity={problem.optimalSpaceComplexity}
                    code={code}
                    isAccepted={isAccepted}
                    isSolved={isSolved}
                    executionTimeMs={executionTimeMs}
                    memoryUsageMb={memoryUsageMb}
                  />
                </div>
              )}

              {activeLeftTab === 'articles' && relatedArticles.length > 0 && (
                <div className="flex flex-col gap-4">
                  <RelatedArticles articles={relatedArticles} isLoading={isLoadingArticles} />
                </div>
              )}

              {isMobile && (
                <div className="sticky bottom-0 left-0 right-0 p-3 pb-safe -mx-4 -mb-4 sm:-mx-6 sm:-mb-6 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/95 to-transparent pt-6 z-10">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => setMobileTab('code')}
                    className="w-full min-h-11 py-2.5 text-xs font-bold uppercase tracking-wider font-geist flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Code2 size={15} />
                    <span>Open Code Editor</span>
                    <span>→</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Panel Resizer (Desktop Only) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem and editor panels"
          aria-valuenow={Math.round(leftRatio)}
          aria-valuemin={22}
          aria-valuemax={75}
          tabIndex={0}
          onPointerDown={isFocusMode ? undefined : handleMouseDown}
          onMouseDown={isFocusMode ? undefined : handleMouseDown}
          onDoubleClick={isFocusMode ? undefined : resetRatio}
          onKeyDown={(e) => {
            if (isFocusMode || e.target !== e.currentTarget) return
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              nudgeRatio(-2)
            } else if (e.key === 'ArrowRight') {
              e.preventDefault()
              nudgeRatio(2)
            } else if (e.key === 'Home') {
              e.preventDefault()
              resetRatio()
            }
          }}
          className={`hidden lg:flex touch-none bg-surface hover:bg-accent/25 shrink-0 active:bg-accent/35 focus-visible:outline-none focus-visible:bg-accent/35 group relative items-center justify-center transition-colors z-20 ${
            isFocusMode ? 'cursor-default w-0' : 'w-2 cursor-col-resize'
          }`}
        >
          {!isFocusMode && (
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-line group-hover:bg-accent transition-colors" />
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setIsFocusMode(!isFocusMode)}
            className={`absolute z-30 w-5 h-8 bg-surface-elevated border border-line rounded-md flex items-center justify-center text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer ${
              isFocusMode ? 'left-3 rotate-180' : '-translate-x-1/2'
            }`}
            title={isFocusMode ? 'Show Description' : 'Focus Mode'}
            aria-label={isFocusMode ? 'Show description panel' : 'Expand editor'}
          >
            <ChevronLeft size={12} />
          </button>
        </div>

        {/* Right Panel: Editor & Results */}
        <div
          ref={rightPaneRef}
          className={`@container min-w-0 flex-col flex-1 overflow-hidden relative bg-surface ${
            mobileTab !== 'problem' ? 'flex w-full' : 'hidden'
          } lg:flex`}
          style={isMobile ? { width: '100%' } : undefined}
        >
          {isFocusMode && (
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden opacity-10">
              <Glow color="var(--color-accent-blue)" size="xl" className="-top-1/2 -left-1/4" />
            </div>
          )}

          {/* Top Bar for Code */}
          <div className={`${isMobile && mobileTab === 'results' ? 'hidden' : 'flex'} items-center gap-2 px-3 whitespace-nowrap ${isMobile && keyboardOpen ? 'py-1' : 'py-1.5'} border-b border-line bg-surface-muted shrink-0 z-10 lg:flex-wrap`}>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-foreground-muted text-xs font-semibold font-geist hidden @[480px]:flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-accent shadow-glow-sm" />
                <span className="hidden @[800px]:inline">JavaScript (ES2024)</span>
                <span className="@[800px]:hidden">JS</span>
              </span>
              <span
                title="Active solve timer for this attempt (pauses when idle, tab hidden, or after Accepted)"
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-elevated/60 px-2.5 py-0.5 font-mono text-[11px] text-foreground-muted tnum"
              >
                <Clock size={10} className="text-accent" />
                {formatTimer(telemetry.attemptSeconds)}
              </span>
              {typeof progress?.bestSolveDurationMs === 'number' && progress.bestSolveDurationMs > 0 && (
                <span
                  title={
                    typeof progress.lastSolveDurationMs === 'number'
                      ? `Personal best: ${formatSolveDuration(progress.bestSolveDurationMs)} · Last solve: ${formatSolveDuration(progress.lastSolveDurationMs)}`
                      : `Personal best solve time: ${formatSolveDuration(progress.bestSolveDurationMs)}`
                  }
                  className="hidden @[760px]:inline-flex items-center gap-1 rounded-full border border-accent-green/25 bg-accent-green/5 px-2 py-0.5 font-mono text-[10px] text-accent-green/90 tnum"
                >
                  <Timer size={10} />
                  <span>Best {formatSolveDuration(progress.bestSolveDurationMs)}</span>
                </span>
              )}
              {isFocusMode && (
                <span className="text-accent text-[9px] font-bold uppercase tracking-wider bg-accent/10 px-2.5 py-0.5 rounded-full border border-accent/25 animate-pulse font-geist">Focus Active</span>
              )}
              {isRecallMode && (
                <span className="text-accent-amber text-[9px] font-bold uppercase tracking-wider bg-accent-amber/10 px-2.5 py-0.5 rounded-full border border-accent-amber/25 animate-pulse font-geist shadow-glow-sm">Recall Mode</span>
              )}
              {activeStage > 0 && (
                <span className="text-accent-amber text-[9px] font-bold uppercase tracking-wider bg-accent-amber/15 px-2.5 py-0.5 rounded-full border border-accent-amber/35 font-geist flex items-center gap-1">
                  <Sparkles size={10} />
                  Part {activeStage + 1} · Follow-Up
                </span>
              )}
            </div>
            <div className="ml-auto flex min-w-0 items-center gap-1.5 max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:no-scrollbar lg:flex-wrap lg:justify-end max-lg:[&>button]:min-h-11 max-lg:[&>button]:min-w-11 max-lg:[&>button]:px-2.5 max-lg:[&>button]:shrink-0">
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
                onClick={() => {
                  telemetry.recordFormat()
                  getActiveEditor()?.format()
                }}
                className="text-text-tertiary text-xs font-bold uppercase tracking-wider hover:text-text-primary font-geist flex items-center gap-1 px-2"
                title="Format code"
                aria-label="Format code"
              >
                <AlignLeft size={12} />
                <span className="hidden @[900px]:inline">Format</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopyCode}
                className="text-text-tertiary text-xs font-bold uppercase tracking-wider hover:text-text-primary font-geist flex items-center gap-1 px-2"
                title="Copy code to clipboard"
                aria-label={copyStatus === 'copied' ? 'Code copied' : 'Copy code'}
              >
                {copyStatus === 'copied' ? <Check size={12} className="text-accent-green" /> : <Copy size={12} />}
                <span className="hidden @[900px]:inline">{copyStatus === 'copied' ? 'Copied' : 'Copy'}</span>
              </Button>
              {isRecallMode && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsGaveUp(true)}
                  disabled={isRecallSuccess || isGaveUp}
                  className="text-accent-red text-xs font-bold uppercase tracking-wider hover:text-accent-red hover:bg-accent-red/10 font-geist border border-accent-red/20 px-2"
                >
                  Give Up
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsResetModalOpen(true)}
                className="text-text-tertiary text-xs font-bold uppercase tracking-wider hover:text-text-primary font-geist flex items-center gap-1 px-2"
                title="Reset starter code"
                aria-label="Reset starter code"
              >
                <RotateCcw size={12} />
                <span className="hidden @[900px]:inline">Reset</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsSettingsOpen(true)}
                className="text-text-tertiary text-xs font-bold uppercase tracking-wider hover:text-text-primary font-geist flex items-center gap-1 px-2"
                title="Editor Settings"
                aria-label="Editor Settings"
              >
                <Settings size={13} />
              </Button>
              {mentorFeaturesEnabled && modeContract.allowMentor && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    telemetry.recordMentorOpen()
                    setIsMentorOpen(true)
                  }}
                  className="text-accent-amber hover:text-foreground bg-accent-amber/10 border-accent-amber/30 hover:bg-accent-amber/20 text-xs font-medium flex items-center gap-1.5 px-2 shrink-0"
                  title="Inspect code with JavaScript Code Mentor"
                  aria-label="JS Mentor"
                >
                  <Sparkles size={12} className="text-accent-amber" />
                  <span className="hidden @[760px]:inline">JS Mentor</span>
                </Button>
              )}
              {!isMobile && (
                <>
                  <div className="hidden @[480px]:block w-px h-4 bg-line mx-1 shrink-0" />
                  <Button
                    variant="secondary"
                    size="sm"
                    title={
                      isStressLocked
                        ? 'Stress & Edge Test is locked during an active Timed Mock / OA session'
                        : 'Auto-generate boundary edge cases and large-N stress inputs (O(N²) TLE check)'
                    }
                    onClick={handleStressTest}
                    isLoading={isStressTesting}
                    disabled={isRunning || isSubmitting || isStressTesting || isStressLocked}
                    className={`flex text-xs font-medium px-2.5 items-center gap-1.5 shrink-0 ${
                      isStressLocked
                        ? 'opacity-55 cursor-not-allowed text-foreground-muted border-line'
                        : 'text-accent-purple bg-accent-purple/10 border-accent-purple/30 hover:bg-accent-purple/20 hover:text-foreground'
                    }`}
                  >
                    {isStressLocked ? <Lock size={11} /> : <FlaskConical size={12} />}
                    <span className="hidden @[900px]:inline">Stress &amp; Edge Test</span>
                    <span className="@[900px]:hidden">Stress</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    title="Run tests (Ctrl/⌘ + Shift + Enter)"
                    onClick={handleRun}
                    isLoading={isRunning}
                    disabled={isRunning || isSubmitting || isStressTesting}
                    className="flex text-text-primary text-xs font-bold uppercase tracking-wider font-geist px-3 items-center gap-1.5"
                  >
                    <Play size={12} className="text-accent-blue" />
                    <span>Run</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    title="Submit (Ctrl/⌘ + Enter)"
                    onClick={handleSubmit}
                    isLoading={isSubmitting}
                    disabled={isRunning || isSubmitting || isStressTesting}
                    className="flex text-xs font-bold uppercase tracking-wider font-geist px-3.5 items-center gap-1.5"
                  >
                    <span>Submit</span>
                    <span className="text-[10px] opacity-70">↵</span>
                  </Button>
                </>
              )}
            </div>
          </div>

          {isDebugMode && debugDiff && (
            <div
              role="status"
              className={`${isMobile && mobileTab === 'results' ? 'hidden' : 'flex'} flex-wrap items-center justify-between gap-2 px-3 @lg:px-4 py-2 border-b border-accent-red/25 bg-accent-red/[0.06] shrink-0 z-10`}
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-red/40 bg-accent-red/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-red font-geist shrink-0">
                  <Bug size={11} />
                  <span>Debug Mode</span>
                </span>
                <span className="text-[11px] text-foreground-muted font-geist truncate">
                  Diagnose the buggy implementation and fix it with minimal diff.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span
                  title={`+${debugDiff.addedLines} added / -${debugDiff.removedLines} removed vs. original buggy starter code`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tnum ${
                    debugDiff.changedLines === 0
                      ? 'border-line bg-surface-elevated/60 text-foreground-muted'
                      : debugDiff.changedLines <= 6
                        ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                        : 'border-accent-amber/35 bg-accent-amber/10 text-accent-amber'
                  }`}
                >
                  <GitCompare size={11} />
                  <span>
                    Diff: {debugDiff.changedLines} {debugDiff.changedLines === 1 ? 'line' : 'lines'}
                  </span>
                </span>
                <span
                  title="Active time spent diagnosing this bug"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tnum ${
                    diagnosedMetrics
                      ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                      : 'border-accent-red/30 bg-surface-elevated/70 text-foreground'
                  }`}
                >
                  <Clock size={11} className={diagnosedMetrics ? 'text-accent-green' : 'text-accent-red'} />
                  <span>
                    {diagnosedMetrics ? 'Diagnosed: ' : 'Diagnose: '}
                    {formatTimer(diagnosedMetrics ? diagnosedMetrics.seconds : telemetry.activeSeconds)}
                  </span>
                </span>
              </div>
            </div>
          )}

          {copyStatus === 'error' && (
            <p role="status" className="px-3 py-1 text-xs text-accent-amber">
              Clipboard unavailable. Select and copy the code from the editor.
            </p>
          )}

          {saveFailed && (
            <p role="alert" className="px-3 py-1 text-xs text-accent-amber">
              Draft couldn’t be saved. Copy your code before leaving.
            </p>
          )}

          {/* Editor Container */}
          <div
            className={`flex-1 overflow-hidden ${
              isMobile && mobileTab === 'results' ? 'hidden' : 'flex flex-col'
            }`}
            style={{ minHeight: 0 }}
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
                    value={code}
                    onChange={handleCodeChange}
                    disableAutocomplete={!modeContract.allowOptionalAutocomplete}
                    onPasteMetrics={telemetry.recordPaste}
                  />
                </Suspense>
                <MobileCodeToolbar
                  editorRef={mobileEditorRef}
                  onRun={handleRun}
                  isRunning={isRunning || isSubmitting}
                />
              </>
            ) : (
              <CodeEditor
                ref={editorRef}
                value={code}
                onChange={handleCodeChange}
                disableAiCompletion={!modeContract.allowAiCompletion}
                disableAutocomplete={!modeContract.allowOptionalAutocomplete}
                onPasteMetrics={telemetry.recordPaste}
              />
            )}
          </div>

          {/* Mobile Bottom Action Bar when editing code (hidden when virtual keyboard is open) */}
          {isMobile && mobileTab === 'code' && !keyboardOpen && (
            <div className="flex items-center gap-2 p-2.5 border-t border-white/[0.08] bg-[#0a0a0a] shrink-0 z-10 pb-safe">
              <Button
                variant="secondary"
                size="md"
                title={
                  isStressLocked
                    ? 'Locked during active Timed Mock / OA session'
                    : 'Run Stress & Edge Test'
                }
                onClick={handleStressTest}
                isLoading={isStressTesting}
                disabled={isRunning || isSubmitting || isStressTesting || isStressLocked}
                className={`min-h-11 px-3 py-2.5 text-xs font-bold uppercase tracking-wider font-geist flex items-center justify-center gap-1.5 ${
                  isStressLocked
                    ? 'opacity-55 cursor-not-allowed text-foreground-muted'
                    : 'text-accent-purple bg-accent-purple/10 border-accent-purple/30'
                }`}
              >
                {isStressLocked ? <Lock size={13} /> : <FlaskConical size={13} />}
                <span>Stress</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                title="Run tests (Ctrl/⌘ + Shift + Enter)"
                onClick={handleRun}
                isLoading={isRunning}
                disabled={isRunning || isSubmitting || isStressTesting}
                className="flex-1 min-h-11 py-2.5 text-xs font-bold uppercase tracking-wider font-geist flex items-center justify-center gap-1.5"
              >
                <Play size={13} className="text-accent-blue" />
                <span>Run Tests</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                title="Submit (Ctrl/⌘ + Enter)"
                onClick={handleSubmit}
                isLoading={isSubmitting}
                disabled={isRunning || isSubmitting || isStressTesting}
                className="flex-1 min-h-11 py-2.5 text-xs font-bold uppercase tracking-wider font-geist flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(59,130,246,0.3)]"
              >
                <span>Submit</span>
                <span className="text-[10px]">↵</span>
              </Button>
            </div>
          )}

          {/* Desktop Vertical Resizer */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize editor and results panels"
            aria-valuenow={Math.round(terminalHeight)}
            aria-valuemin={120}
            aria-valuemax={640}
            tabIndex={0}
            onPointerDown={handleTerminalMouseDown}
            onMouseDown={handleTerminalMouseDown}
            onDoubleClick={resetHeight}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                nudgeHeight(20)
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                nudgeHeight(-20)
              }
            }}
            className="hidden lg:flex touch-none items-center h-2 bg-surface hover:bg-accent/25 active:bg-accent/35 focus-visible:outline-none focus-visible:bg-accent/35 cursor-row-resize transition-colors shrink-0 group/vresizer relative z-20"
          >
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-line group-hover/vresizer:bg-accent transition-colors" />
          </div>

          {/* Results Panel Container */}
          <div
            className={`flex-col min-h-0 shrink-0 z-10 bg-surface ${
              isMobile ? (mobileTab === 'results' ? 'flex-1 flex overflow-hidden' : 'hidden') : 'flex max-h-[72%]'
            }`}
            style={isMobile ? undefined : { height: `${terminalHeight}px` }}
          >
            {syncError && (
              <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2 bg-accent-amber/10 border-b border-accent-amber/25 shrink-0">
                <span className="text-accent-amber text-[11px] font-geist font-medium truncate">
                  {syncError}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="text-[10px] font-geist font-bold uppercase tracking-wider px-2.5 py-1 flex items-center gap-1 shrink-0 border-accent-amber/30 text-accent-amber hover:bg-accent-amber/15"
                >
                  <RefreshCw size={11} />
                  <span>Retry Save</span>
                </Button>
              </div>
            )}
            {isAccepted && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 bg-accent-green/5 border-b border-accent-green/20 relative overflow-hidden shrink-0">
                <div className="absolute top-0 left-0 w-full h-full bg-accent-green/5 animate-pulse pointer-events-none" />
                <div className="flex flex-wrap items-center gap-3 relative z-10">
                  <span className="text-accent-green text-[10px] font-bold uppercase tracking-[0.1em] font-geist">
                    {activeStage > 0
                      ? `Part ${activeStage + 1} Follow-Up Cleared!`
                      : isDebugMode
                        ? 'Bug Fixed — All Tests Passed'
                        : 'Accepted — All passed'}
                  </span>
                  {isDebugMode && diagnosedMetrics && activeStage === 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-accent-green/35 bg-accent-green/15 text-accent-green text-[10px] font-mono font-bold tnum">
                      <Bug size={10} />
                      <span>
                        Diagnosed in {formatTimer(diagnosedMetrics.seconds)} · {diagnosedMetrics.diffLines}{' '}
                        {diagnosedMetrics.diffLines === 1 ? 'line' : 'lines'} changed
                      </span>
                    </span>
                  )}
                  {activeStage === 0 && typeof lastSolveDurationMs === 'number' && lastSolveDurationMs > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isRecallMode) {
                          handleLeftTabChange('submissions')
                          if (isMobile) setMobileTab('problem')
                        }
                      }}
                      title="View full solve time history & retention comparison in Submissions"
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/10 bg-white/[0.04] text-text-primary text-[10px] font-mono font-semibold cursor-pointer hover:border-white/25 transition-all"
                    >
                      <Timer size={10} className="text-accent-blue" />
                      <span>Solved in {formatSolveDuration(lastSolveDurationMs)}</span>
                    </button>
                  )}
                  {activeStage === 0 && lastRetentionComparison && lastRetentionComparison.timedAcceptedCount >= 2 && lastRetentionComparison.deltaFromPreviousMs !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isRecallMode) {
                          handleLeftTabChange('submissions')
                          if (isMobile) setMobileTab('problem')
                        }
                      }}
                      title={lastRetentionComparison.summaryLabel}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-geist font-bold cursor-pointer transition-all ${
                        lastRetentionComparison.status === 'strong'
                          ? 'bg-accent-green/15 border-accent-green/40 text-accent-green'
                          : lastRetentionComparison.status === 'steady'
                            ? 'bg-accent-amber/15 border-accent-amber/40 text-accent-amber'
                            : 'bg-accent-red/15 border-accent-red/40 text-accent-red'
                      }`}
                    >
                      {lastRetentionComparison.deltaFromPreviousMs <= 0 ? (
                        <TrendingDown size={11} />
                      ) : (
                        <TrendingUp size={11} />
                      )}
                      <span>
                        {formatDurationDelta(lastRetentionComparison.deltaFromPreviousMs)} vs last
                        {lastRetentionComparison.deltaFromPreviousPct !== null
                          ? ` (${lastRetentionComparison.deltaFromPreviousPct > 0 ? '+' : ''}${lastRetentionComparison.deltaFromPreviousPct}%)`
                          : ''}
                        {' · '}
                        {lastRetentionComparison.status === 'strong'
                          ? 'Strong Retention'
                          : lastRetentionComparison.status === 'steady'
                            ? 'Steady'
                            : 'Needs Review'}
                      </span>
                    </button>
                  )}
                  {activeStage === 0 && lastRetentionComparison && lastRetentionComparison.status === 'baseline' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-accent-blue/30 bg-accent-blue/10 text-accent-blue text-[10px] font-geist font-medium">
                      Baseline saved · Revisit later to compare retention
                    </span>
                  )}
                  {activeStage === 0 && followUps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSelectStage(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-accent-amber/45 bg-accent-amber/15 text-accent-amber text-[10px] font-geist font-bold uppercase tracking-wider cursor-pointer hover:bg-accent-amber/25 transition-all"
                    >
                      <Sparkles size={10} />
                      <span>Part 2 Follow-Up</span>
                      <ArrowRight size={10} />
                    </button>
                  )}
                  {activeStage > 0 && activeStage < followUps.length && (
                    <button
                      type="button"
                      onClick={() => handleSelectStage(activeStage + 1)}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-accent-amber/45 bg-accent-amber/15 text-accent-amber text-[10px] font-geist font-bold uppercase tracking-wider cursor-pointer hover:bg-accent-amber/25 transition-all"
                    >
                      <Sparkles size={10} />
                      <span>Part {activeStage + 2} Follow-Up</span>
                      <ArrowRight size={10} />
                    </button>
                  )}
                  {activeStage === 0 && (complexityGrade ? (
                    <button
                      type="button"
                      onClick={() => setIsComplexityModalOpen(true)}
                      className={`px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-bold transition-all cursor-pointer ${
                        complexityGrade.bothCorrect
                          ? 'bg-accent-green/15 border-accent-green/40 text-accent-green'
                          : 'bg-accent-amber/15 border-accent-amber/40 text-accent-amber'
                      }`}
                      title="View complexity analysis breakdown"
                    >
                      Big-O {complexityGrade.bothCorrect ? '✓' : '!'} {formatComplexityDisplay(complexityGrade.optimalTime)} / {formatComplexityDisplay(complexityGrade.optimalSpace)}
                    </button>
                  ) : !isRecallMode ? (
                    <button
                      type="button"
                      onClick={() => setIsComplexityModalOpen(true)}
                      className="px-2.5 py-0.5 rounded-full border border-accent-blue/40 bg-accent-blue/15 text-accent-blue text-[10px] font-geist font-bold uppercase tracking-wider cursor-pointer hover:bg-accent-blue/25 transition-all"
                    >
                      Check Big-O
                    </button>
                  ) : null)}
                  {lastSubmissionId && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-geist">
                      <span className="text-text-tertiary uppercase tracking-wider">Confidence:</span>
                      {(['shaky', 'solid', 'mastered'] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => void handleSaveReflection({ confidence: level })}
                          className={`min-h-9 px-3 py-1 rounded-full border uppercase tracking-wider font-bold transition-all cursor-pointer ${
                            reflectionConfidence === level
                              ? 'bg-accent-green/20 border-accent-green/50 text-accent-green'
                              : 'bg-surface-muted/60 border-line text-foreground-muted hover:text-foreground'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                      <span className="text-foreground-muted uppercase tracking-wider ml-1">Approach:</span>
                      {([
                        { id: 'optimal', label: 'Optimal' },
                        { id: 'brute-force', label: 'Brute' },
                        { id: 'needed-hint', label: 'Hint' },
                      ] as const).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handleSaveReflection({ approach: item.id })}
                          className={`min-h-9 px-3 py-1 rounded-full border uppercase tracking-wider font-bold transition-all cursor-pointer ${
                            reflectionApproach === item.id
                              ? 'bg-accent/20 border-accent/50 text-accent'
                              : 'bg-surface-muted/60 border-line text-foreground-muted hover:text-foreground'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                      {reflectionSaved && (
                        <span className="text-accent-green/80 ml-1">✓ Saved</span>
                      )}
                    </div>
                  )}
                </div>
                {nextId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-accent-green hover:text-accent-green font-geist text-[10px] font-bold uppercase tracking-widest relative z-10 border-accent-green/20 hover:bg-accent-green/10 shrink-0"
                    onClick={() => navigate(`/problem/${nextId}`)}
                  >
                    Next Problem →
                  </Button>
                )}
              </div>
            )}
            {(results || verdict) && !isRecallMode && (
              <div
                role="region"
                aria-label="Mode contract and outside-help declaration"
                className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-1.5 bg-surface-muted/80 border-b border-line text-[10px] font-geist shrink-0"
              >
                <div className="flex flex-wrap items-center gap-2 text-foreground-muted">
                  <span className="px-2 py-0.5 rounded-full border border-line-strong bg-surface-elevated text-foreground font-bold uppercase tracking-wider">
                    {modeContract.label}
                  </span>
                  {telemetry.preservedAttemptSessionId && (
                    <span className="px-2 py-0.5 rounded-full border border-accent-blue/30 bg-accent-blue/10 text-accent-blue font-semibold">
                      Switched from preserved attempt
                    </span>
                  )}
                  <span title={modeContract.allowedTools.join(', ')}>
                    Allowed: <span className="text-foreground">{modeContract.allowedTools.slice(0, 2).join(', ')}</span>
                  </span>
                  <span>
                    Autocomplete:{' '}
                    <span className="text-foreground">
                      {modeContract.allowOptionalAutocomplete
                        ? (telemetry.autocompleteEnabled ?? editorIntellisense) ? 'On' : 'Off'
                        : 'Off'}
                    </span>
                  </span>
                  {telemetry.pasteCount > 0 && (
                    <span className="text-accent-amber">
                      Paste recorded: {telemetry.pasteCount} ({telemetry.pasteCharsTotal} chars · no clipboard text saved)
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="uppercase tracking-wider text-text-tertiary">Outside help:</span>
                  <button
                    type="button"
                    aria-pressed={telemetry.declaredNoOutsideHelp === true}
                    onClick={() => {
                      setOutsideHelpSources([])
                      telemetry.recordOutsideHelpDeclaration(true, [])
                    }}
                    className={`px-2 py-0.5 rounded-full border font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                      telemetry.declaredNoOutsideHelp === true
                        ? 'bg-accent-green/15 border-accent-green/40 text-accent-green'
                        : 'border-line text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    None used
                  </button>
                  <button
                    type="button"
                    aria-pressed={telemetry.declaredNoOutsideHelp === false}
                    onClick={() =>
                      telemetry.recordOutsideHelpDeclaration(
                        false,
                        outsideHelpSources.length > 0 ? outsideHelpSources : ['docs'],
                      )
                    }
                    className={`px-2 py-0.5 rounded-full border font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                      telemetry.declaredNoOutsideHelp === false
                        ? 'bg-accent-amber/15 border-accent-amber/40 text-accent-amber'
                        : 'border-line text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    Used help
                  </button>
                  {telemetry.declaredNoOutsideHelp === false &&
                    OUTSIDE_HELP_SOURCE_OPTIONS.map((opt) => {
                      const active = outsideHelpSources.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? outsideHelpSources.filter((s) => s !== opt.id)
                              : [...outsideHelpSources, opt.id]
                            setOutsideHelpSources(next)
                            telemetry.recordOutsideHelpDeclaration(false, next.length ? next : ['external'])
                          }}
                          className={`px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                            active
                              ? 'bg-accent-amber/20 border-accent-amber/40 text-accent-amber'
                              : 'border-line text-text-tertiary hover:text-foreground'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  <span className="text-text-tertiary hidden xl:inline">
                    · {modeContract.honestyNotice}
                  </span>
                </div>
              </div>
            )}
            <StressTestPanel
              report={stressReport}
              isRunning={isStressTesting}
              onRerun={handleStressTest}
              onClose={() => setStressReport(null)}
              onAddCounterexample={handleAddCounterexample}
            />
            <div
              className="flex-1 min-h-0 overflow-hidden"
            >
              <ResultsPanel
                results={results}
                isRunning={isRunning || isSubmitting}
                verdict={verdict ?? undefined}
                executionError={executionError}
                action={lastAction}
                executionTimeMs={executionTimeMs}
                memoryUsageMb={memoryUsageMb}
                beatsRuntime={beatsRuntime}
                beatsMemory={beatsMemory}
                testcases={testcases}
                activeCaseIndex={activeCaseIndex}
                onSelectCase={setActiveCaseIndex}
                onUpdateCaseInput={handleUpdateCaseInput}
                onAddCustomCase={handleAddCustomCase}
                onDeleteCase={handleDeleteCase}
                onResetTestcases={handleResetTestcases}
                activeBottomTab={activeBottomTab}
                onTabChange={setActiveBottomTab}
                onRun={handleRun}
              />
            </div>

            {/* Mobile Back to Code Button in Results */}
            {isMobile && mobileTab === 'results' && (
              <div className="p-2.5 border-t border-white/[0.08] bg-[#0a0a0a] shrink-0 pb-safe">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setMobileTab('code')}
                  className="w-full py-2.5 text-xs font-bold uppercase tracking-wider font-geist flex items-center justify-center gap-1.5"
                >
                  <Code2 size={13} />
                  <span>Return to Code Editor</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isResetModalOpen}
        title="Reset Buffer?"
        message="This will restore the original starter code. Current progress in the buffer will be purged."
        confirmLabel="Reset"
        cancelLabel="Cancel"
        onConfirm={handleReset}
        onCancel={() => setIsResetModalOpen(false)}
      />

      <JsMentorModal
        isOpen={isMentorOpen && mentorFeaturesEnabled && modeContract.allowMentor}
        onClose={() => setIsMentorOpen(false)}
        code={code}
      />

      <Modal
        isOpen={isSwitchModeModalOpen}
        title="Switch to Assisted Practice?"
        message="Your current attempt will be sealed and preserved intact. A new Practice session will begin with subsequent hints and help clearly marked."
        confirmLabel="Preserve & Switch"
        cancelLabel="Stay in Mode"
        onConfirm={handleConfirmSwitchToAssisted}
        onCancel={() => setIsSwitchModeModalOpen(false)}
      />

      <EditorSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <ComplexityQuizModal
        isOpen={isComplexityModalOpen}
        problemTitle={problem.title}
        optimalTimeComplexity={problem.optimalTimeComplexity}
        optimalSpaceComplexity={problem.optimalSpaceComplexity}
        grade={complexityGrade}
        isSubmitting={isGradingComplexity}
        nextId={nextId}
        hasFollowUp={followUps.length > 0}
        onSubmit={handleGradeComplexity}
        onClose={() => setIsComplexityModalOpen(false)}
        onStartFollowUp={followUps.length > 0 ? () => handleSelectStage(1) : undefined}
        onNextProblem={nextId ? () => navigate(`/problem/${nextId}`) : undefined}
      />

      {(isRecallSuccess || isGaveUp) && (
        <RecallDiffPanel
          originalCode={problem.solution}
          modifiedCode={code}
          isGaveUp={isGaveUp}
          onComplete={handleRecallComplete}
        />
      )}
    </div>
  )
}
