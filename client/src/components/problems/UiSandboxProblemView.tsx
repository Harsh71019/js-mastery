import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import confetti from 'canvas-confetti'
import {
  FileText,
  CheckCircle2,
  XCircle,
  BookOpen,
  StickyNote,
  Play,
  RotateCcw,
  RefreshCw,
  Monitor,
  Tablet,
  Smartphone,
  Terminal,
  Sparkles,
  AlignLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Loader2,
  Trash2,
  Eye,
} from 'lucide-react'
import type { UiProblem, LogicStep } from '@/types/problem'
import { useLocalText } from '@/hooks/useLocalText'
import { usePanelResize } from '@/hooks/usePanelResize'
import { useVerticalResize } from '@/hooks/useVerticalResize'
import { useMobileViewport } from '@/hooks/useMobileViewport'
import { useLightweightTelemetry } from '@/hooks/useLightweightTelemetry'
import { useProgressStore } from '@/store/useProgressStore'
import { CodeEditor, type CodeEditorHandle } from '@/components/editor/CodeEditor'
import { NotesPanel } from '@/components/problems/NotesPanel'
import { MarkdownContent } from '@/components/ui/MarkdownContent'
import { DifficultyBadge, TypeBadge, CompanyBadge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import {
  buildDomPreviewSrcDoc,
  runUiChecks,
  type SandboxConsoleEntry,
  type SandboxConsoleLevel,
  type UiCheckRunSummary,
} from '@/runner/domSandbox'

interface UiSandboxProblemViewProps {
  readonly problem: UiProblem
  readonly nextId: string | null
  readonly prevId: string | null
}

type LeftTab = 'description' | 'checks' | 'solution' | 'notes'
type EditorFileTab = 'html' | 'css' | 'js'
type ViewportMode = 'full' | 'tablet' | 'mobile'

const VIEWPORT_WIDTH: Record<ViewportMode, string> = {
  full: '100%',
  tablet: '768px',
  mobile: '375px',
}

const selectSolvedProblems = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.solvedProblems
const selectMarkSolved = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.markSolved
const selectIncrementAttempts = (state: ReturnType<typeof useProgressStore.getState>) =>
  state.incrementAttempts

export const UiSandboxProblemView = ({
  problem,
  nextId,
  prevId,
}: UiSandboxProblemViewProps): React.JSX.Element => {
  const navigate = useNavigate()
  const solvedProblems = useProgressStore(selectSolvedProblems)
  const markSolved = useProgressStore(selectMarkSolved)
  const incrementAttempts = useProgressStore(selectIncrementAttempts)
  const isSolved = Boolean(solvedProblems[problem.id])

  const telemetry = useLightweightTelemetry({
    problemId: problem.id,
    problemTitle: problem.title,
    category: problem.category,
    difficulty: problem.difficulty,
    patternTag: problem.patternTag,
    problemType: 'ui',
    mode: 'practice',
  })

  const htmlStore = useLocalText(`ui-sandbox-html-${problem.id}`)
  const cssStore = useLocalText(`ui-sandbox-css-${problem.id}`)
  const jsStore = useLocalText(`ui-sandbox-js-${problem.id}`)

  const html = htmlStore.value ?? problem.starterHtml
  const css = cssStore.value ?? problem.starterCss
  const js = jsStore.value ?? problem.starterJs
  const setHtml = htmlStore.save
  const setCss = cssStore.save
  const setJs = jsStore.save

  const [leftTab, setLeftTab] = useState<LeftTab>('description')
  const [activeFile, setActiveFile] = useState<EditorFileTab>('js')
  const [solutionFileTab, setSolutionFileTab] = useState<EditorFileTab>('js')
  const [viewport, setViewport] = useState<ViewportMode>('full')
  const [autoPreview, setAutoPreview] = useState(true)
  const [previewKey, setPreviewKey] = useState(0)
  const [showConsole, setShowConsole] = useState(false)
  const [consoleEntries, setConsoleEntries] = useState<SandboxConsoleEntry[]>([])
  const [isRunningChecks, setIsRunningChecks] = useState(false)
  const [checkSummary, setCheckSummary] = useState<UiCheckRunSummary | null>(null)
  const [copiedSolution, setCopiedSolution] = useState(false)
  const [confirmLoadSolution, setConfirmLoadSolution] = useState(false)

  const [debouncedCode, setDebouncedCode] = useState({ html, css, js })
  const editorRef = useRef<CodeEditorHandle>(null)
  const previewIframeRef = useRef<HTMLIFrameElement>(null)

  const { isMobile } = useMobileViewport()

  const {
    leftRatio,
    isDragging: isHorizontalDragging,
    containerRef,
    handleMouseDown: handleHorizontalMouseDown,
    handleMouseMove: handleHorizontalMouseMove,
    handleMouseUp: handleHorizontalMouseUp,
    resetRatio,
    nudgeRatio,
  } = usePanelResize()

  const {
    height: previewHeight,
    isDragging: isVerticalDragging,
    containerRef: rightPaneRef,
    handleMouseDown: handleVerticalMouseDown,
    resetHeight,
    nudgeHeight,
  } = useVerticalResize()

  useEffect(() => {
    if (!autoPreview) return
    const timer = window.setTimeout(() => {
      setDebouncedCode({ html, css, js })
      setConsoleEntries([])
    }, 320)
    return () => window.clearTimeout(timer)
  }, [html, css, js, autoPreview])

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      const iframeWindow = previewIframeRef.current?.contentWindow
      if (!iframeWindow || event.source !== (iframeWindow as unknown)) return
      if (event.data?.type !== 'dom-sandbox-console') return
      const level = (event.data.level as SandboxConsoleLevel) || 'log'
      const message = typeof event.data.message === 'string' ? event.data.message : String(event.data.message ?? '')
      setConsoleEntries((prev) => [
        ...prev.slice(-99),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level,
          message,
          timestamp: Date.now(),
        },
      ])
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const previewSrcDoc = useMemo(
    () => buildDomPreviewSrcDoc(debouncedCode.html, debouncedCode.css, debouncedCode.js),
    [debouncedCode.html, debouncedCode.css, debouncedCode.js],
  )

  const handleRefreshPreview = useCallback((): void => {
    setConsoleEntries([])
    setDebouncedCode({ html, css, js })
    setPreviewKey((k) => k + 1)
  }, [html, css, js])

  const handleReset = useCallback((): void => {
    setHtml(problem.starterHtml)
    setCss(problem.starterCss)
    setJs(problem.starterJs)
    setDebouncedCode({
      html: problem.starterHtml,
      css: problem.starterCss,
      js: problem.starterJs,
    })
    setConsoleEntries([])
    setCheckSummary(null)
    setPreviewKey((k) => k + 1)
  }, [problem.starterHtml, problem.starterCss, problem.starterJs, setHtml, setCss, setJs])

  const executeChecks = useCallback(
    async (isSubmit: boolean): Promise<void> => {
      setIsRunningChecks(true)
      setLeftTab('checks')
      try {
        const summary = await runUiChecks(html, css, js, problem.uiChecks)
        setCheckSummary(summary)
        const total = summary.results.length
        const passed = summary.results.filter((r) => r.passed).length
        const passPct = total > 0 ? Math.round((passed / total) * 100) : summary.allPassed ? 100 : 0
        telemetry.recordAttempt(summary.allPassed, passPct, js)
        const meta = {
          title: problem.title,
          category: problem.category,
          difficulty: problem.difficulty,
          type: 'ui' as const,
        }
        if (isSubmit) {
          if (summary.allPassed) {
            const combinedCode = `<!-- HTML -->\n${html}\n\n/* CSS */\n${css}\n\n// JS\n${js}`
            markSolved(problem.id, meta, summary.totalDurationMs, combinedCode)
            void confetti({
              particleCount: 55,
              spread: 65,
              origin: { y: 0.7 },
              colors: ['#4f8dff', '#2dd4a0', '#9b7bff'],
            })
          } else {
            incrementAttempts(problem.id, summary.totalDurationMs, undefined, undefined, meta)
          }
        }
      } finally {
        setIsRunningChecks(false)
      }
    },
    [html, css, js, problem, markSolved, incrementAttempts, telemetry],
  )

  const activeEditorValue = activeFile === 'html' ? html : activeFile === 'css' ? css : js
  const handleActiveEditorChange = useCallback(
    (val: string) => {
      const prevLen = activeFile === 'html' ? html.length : activeFile === 'css' ? css.length : js.length
      telemetry.recordInteraction(val.length - prevLen)
      if (activeFile === 'html') setHtml(val)
      else if (activeFile === 'css') setCss(val)
      else setJs(val)
    },
    [activeFile, html.length, css.length, js.length, setHtml, setCss, setJs, telemetry],
  )
  const activeEditorLanguage = activeFile === 'html' ? 'html' : activeFile === 'css' ? 'css' : 'javascript'

  const activeSolutionCode =
    solutionFileTab === 'html'
      ? problem.solutionHtml
      : solutionFileTab === 'css'
        ? problem.solutionCss
        : problem.solutionJs

  const handleCopySolution = useCallback((): void => {
    void navigator.clipboard.writeText(activeSolutionCode)
    setCopiedSolution(true)
    window.setTimeout(() => setCopiedSolution(false), 1600)
  }, [activeSolutionCode])

  const handleLoadSolution = useCallback((): void => {
    telemetry.recordSolutionPeek()
    setHtml(problem.solutionHtml)
    setCss(problem.solutionCss)
    setJs(problem.solutionJs)
    setDebouncedCode({
      html: problem.solutionHtml,
      css: problem.solutionCss,
      js: problem.solutionJs,
    })
    setPreviewKey((k) => k + 1)
    setConfirmLoadSolution(false)
  }, [problem.solutionHtml, problem.solutionCss, problem.solutionJs, setHtml, setCss, setJs, telemetry])

  const errorCount = consoleEntries.filter((e) => e.level === 'error').length

  return (
    <div
      ref={containerRef}
      onMouseMove={handleHorizontalMouseMove}
      onMouseUp={handleHorizontalMouseUp}
      className="flex flex-col lg:flex-row h-[calc(100dvh-var(--app-header-height))] overflow-hidden bg-bg-primary text-foreground"
    >
      {(isHorizontalDragging || isVerticalDragging) && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 select-none ${
            isHorizontalDragging ? 'cursor-col-resize' : 'cursor-row-resize'
          }`}
        />
      )}

      {/* Left Pane: Specification, Checks, Solution, Notes */}
      <section
        style={isMobile ? { width: '100%' } : { width: `${leftRatio}%` }}
        className="flex flex-col h-[42vh] lg:h-full border-b lg:border-b-0 lg:border-r border-line bg-surface-muted/40 min-w-0 lg:flex-none lg:shrink-0"
      >
        {/* Problem Header */}
        <div className="px-4 py-3 border-b border-line flex flex-col gap-2 bg-bg-secondary/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isSolved && (
                <CheckCircle2 size={15} className="text-accent-green shrink-0" />
              )}
              <h1 className="font-display text-sm sm:text-base font-bold text-foreground truncate">
                {problem.title}
              </h1>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!prevId}
                onClick={() => prevId && navigate(`/problem/${prevId}`)}
                aria-label="Previous UI challenge"
                className="p-1.5 rounded-lg border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={!nextId}
                onClick={() => nextId && navigate(`/problem/${nextId}`)}
                aria-label="Next UI challenge"
                className="p-1.5 rounded-lg border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <DifficultyBadge difficulty={problem.difficulty} />
            <TypeBadge type="ui" />
            <span className="px-2 py-0.5 rounded-full border border-line bg-surface-elevated/60 text-[10px] font-geist text-foreground-muted">
              ~{problem.estimatedMinutes}m
            </span>
            {problem.companies?.slice(0, 3).map((slug) => (
              <CompanyBadge key={slug} slug={slug} />
            ))}
          </div>
        </div>

        {/* Left Tabs */}
        <div className="flex items-center gap-1 px-3 py-2 border-b border-line bg-bg-secondary/40 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'description', label: 'Spec', icon: FileText },
              {
                id: 'checks',
                label: checkSummary
                  ? `Checks (${checkSummary.results.filter((r) => r.passed).length}/${checkSummary.results.length})`
                  : `Checks (${problem.uiChecks.length})`,
                icon: CheckCircle2,
              },
              { id: 'solution', label: 'Solution', icon: BookOpen },
              { id: 'notes', label: 'Notes', icon: StickyNote },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = leftTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-geist font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-accent/15 text-accent border border-accent/35'
                    : 'text-foreground-muted hover:text-foreground border border-transparent hover:bg-white/[0.04]'
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        {/* Left Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 flex flex-col gap-5">
          {leftTab === 'description' && (
            <>
              <div className="text-sm text-foreground/90 leading-relaxed">
                <MarkdownContent content={problem.description} />
              </div>

              <div className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                  Acceptance Criteria
                </span>
                <ul className="flex flex-col gap-2">
                  {problem.whatShouldHappen.map((step, idx) => {
                    const text = typeof step === 'string' ? step : (step as LogicStep).text
                    return (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-foreground/90 leading-relaxed">
                        <span className="w-5 h-5 rounded-full bg-accent/15 border border-accent/30 text-accent font-geist text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{text}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div className="rounded-2xl border border-accent-purple/25 bg-accent-purple/[0.06] p-4 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-accent-purple text-[11px] font-bold uppercase tracking-wider font-geist">
                  <Sparkles size={13} />
                  <span>UI Pattern: {problem.patternTag}</span>
                </div>
                <p className="text-xs text-foreground-muted leading-relaxed">
                  {problem.patternExplanation}
                </p>
              </div>
            </>
          )}

          {leftTab === 'checks' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted font-geist">
                  Automated DOM Verification
                </span>
                {checkSummary && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase font-geist border ${
                      checkSummary.allPassed
                        ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                        : 'border-accent-red/35 bg-accent-red/10 text-accent-red'
                    }`}
                  >
                    {checkSummary.allPassed ? 'All Checks Passed' : 'Needs Fixes'} · {checkSummary.totalDurationMs}ms
                  </span>
                )}
              </div>

              {isRunningChecks ? (
                <div className="rounded-2xl border border-line bg-surface-elevated/40 p-6 flex items-center justify-center gap-2.5 text-xs text-foreground-muted font-geist">
                  <Loader2 size={15} className="animate-spin text-accent" />
                  <span>Running sandboxed DOM checks...</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {problem.uiChecks.map((check) => {
                    const res = checkSummary?.results.find((r) => r.id === check.id)
                    return (
                      <div
                        key={check.id}
                        className={`rounded-2xl border p-3.5 flex flex-col gap-1.5 ${
                          res
                            ? res.passed
                              ? 'border-accent-green/30 bg-accent-green/[0.06]'
                              : 'border-accent-red/30 bg-accent-red/[0.06]'
                            : 'border-line bg-surface-elevated/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {res ? (
                              res.passed ? (
                                <CheckCircle2 size={15} className="text-accent-green shrink-0" />
                              ) : (
                                <XCircle size={15} className="text-accent-red shrink-0" />
                              )
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full border border-line-strong shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-foreground">{check.label}</span>
                          </div>
                          {res && (
                            <span className="text-[10px] font-geist text-foreground-muted shrink-0">
                              {res.durationMs}ms
                            </span>
                          )}
                        </div>
                        {res?.error && (
                          <pre className="mt-1 p-2.5 rounded-xl bg-black/50 border border-accent-red/20 text-[11px] font-geist text-accent-red whitespace-pre-wrap break-words">
                            {res.error}
                          </pre>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {leftTab === 'solution' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 rounded-full border border-line bg-surface-muted p-0.5">
                  {(['html', 'css', 'js'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSolutionFileTab(tab)}
                      className={`px-3 py-1 rounded-full text-[11px] font-geist font-bold uppercase cursor-pointer transition-colors ${
                        solutionFileTab === tab
                          ? 'bg-accent/20 text-accent'
                          : 'text-foreground-muted hover:text-foreground'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySolution}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-line bg-surface-muted text-[11px] font-geist text-foreground-muted hover:text-foreground cursor-pointer"
                  >
                    {copiedSolution ? <Check size={12} className="text-accent-green" /> : <Copy size={12} />}
                    <span>{copiedSolution ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLoadSolution(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-accent/35 bg-accent/15 text-[11px] font-geist font-semibold text-accent hover:bg-accent/25 cursor-pointer"
                  >
                    <span>Load into Sandbox</span>
                  </button>
                </div>
              </div>
              <pre className="p-4 rounded-2xl border border-line bg-[#050505] text-[12px] font-geist text-foreground/90 overflow-x-auto leading-relaxed">
                <code>{activeSolutionCode}</code>
              </pre>
            </div>
          )}

          {leftTab === 'notes' && (
            <NotesPanel problemId={problem.id} problemTitle={problem.title} />
          )}
        </div>
      </section>

      {/* Horizontal Resize Divider */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize specification and sandbox panels"
        aria-valuenow={Math.round(leftRatio)}
        aria-valuemin={22}
        aria-valuemax={75}
        tabIndex={0}
        onPointerDown={handleHorizontalMouseDown}
        onMouseDown={handleHorizontalMouseDown}
        onDoubleClick={resetRatio}
        onKeyDown={(e) => {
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
        className={`hidden lg:flex touch-none w-2 cursor-col-resize items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:bg-accent/35 ${
          isHorizontalDragging ? 'bg-accent/35' : 'bg-bg-secondary hover:bg-accent/25'
        }`}
      >
        <div className="h-10 w-0.5 rounded-full bg-white/20" />
      </div>

      {/* Right Pane: Code Editor (HTML/CSS/JS) + Live Sandboxed Preview */}
      <section ref={rightPaneRef} className="flex-1 flex flex-col min-w-0 h-[58vh] lg:h-full overflow-hidden">
        {/* Top Half: Multi-file Editor */}
        <div className="flex-1 flex flex-col min-h-[180px] border-b border-line overflow-hidden">
          {/* Editor Toolbar */}
          <div className="px-3 py-2 border-b border-line bg-bg-secondary/70 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 rounded-full border border-line bg-surface-muted/80 p-0.5">
              {(
                [
                  { id: 'html', label: 'index.html', dot: 'bg-accent-amber' },
                  { id: 'css', label: 'styles.css', dot: 'bg-sky-400' },
                  { id: 'js', label: 'app.js', dot: 'bg-accent-green' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFile(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-geist font-semibold transition-all cursor-pointer ${
                    activeFile === tab.id
                      ? 'bg-surface-elevated text-foreground border border-line-strong shadow-sm'
                      : 'text-foreground-muted hover:text-foreground border border-transparent'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${tab.dot}`} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => editorRef.current?.format()}
                title="Format code"
                className="p-1.5 rounded-lg border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground cursor-pointer"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset starter files"
                className="p-1.5 rounded-lg border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground cursor-pointer"
              >
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                disabled={isRunningChecks}
                onClick={() => void executeChecks(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line-strong bg-surface-elevated text-foreground hover:border-accent/50 text-[11px] font-geist font-semibold cursor-pointer disabled:opacity-50"
              >
                {isRunningChecks ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} className="text-accent" />}
                <span>Run Checks</span>
              </button>
              <button
                type="button"
                disabled={isRunningChecks}
                onClick={() => void executeChecks(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-green text-accent-foreground hover:brightness-110 text-[11px] font-geist font-bold cursor-pointer disabled:opacity-50 shadow-green-glow"
              >
                <CheckCircle2 size={12} />
                <span>Submit</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 bg-[#050505]">
            <CodeEditor
              ref={editorRef}
              value={activeEditorValue}
              onChange={handleActiveEditorChange}
              language={activeEditorLanguage}
            />
          </div>
        </div>

        {/* Vertical Resize Bar */}
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize editor and preview panels"
          aria-valuenow={Math.round(previewHeight)}
          aria-valuemin={120}
          aria-valuemax={640}
          tabIndex={0}
          onPointerDown={handleVerticalMouseDown}
          onMouseDown={handleVerticalMouseDown}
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
          className={`h-2 touch-none cursor-row-resize flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:bg-accent/35 ${
            isVerticalDragging ? 'bg-accent/40' : 'bg-bg-secondary hover:bg-accent/25'
          }`}
        >
          <div className="w-10 h-0.5 rounded-full bg-white/20" />
        </div>

        {/* Bottom Half: Sandboxed Live Preview + Console */}
        <div
          style={{ height: `${Math.max(240, previewHeight)}px` }}
          className="flex flex-col min-h-[200px] bg-bg-primary overflow-hidden shrink-0"
        >
          <div className="px-3 py-1.5 border-b border-line bg-bg-secondary/70 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-geist font-bold uppercase tracking-wider text-foreground">
                <Eye size={13} className="text-sky-400" />
                <span>Live Preview</span>
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-geist text-foreground-muted px-2 py-0.5 rounded-full border border-line bg-surface-muted/60">
                sandbox=&quot;allow-scripts&quot;
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Viewport Presets */}
              <div className="hidden sm:flex items-center gap-0.5 rounded-full border border-line bg-surface-muted/70 p-0.5">
                {(
                  [
                    { id: 'full', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'Tablet (768px)' },
                    { id: 'mobile', icon: Smartphone, label: 'Mobile (375px)' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    title={label}
                    onClick={() => setViewport(id)}
                    className={`p-1 rounded-full cursor-pointer transition-colors ${
                      viewport === id
                        ? 'bg-accent/20 text-accent'
                        : 'text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    <Icon size={12} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAutoPreview((prev) => !prev)}
                className={`px-2.5 py-1 rounded-full border text-[10px] font-geist font-semibold cursor-pointer ${
                  autoPreview
                    ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                    : 'border-line bg-surface-muted text-foreground-muted'
                }`}
              >
                Auto: {autoPreview ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={handleRefreshPreview}
                title="Reload preview"
                className="p-1.5 rounded-lg border border-line bg-surface-muted/60 text-foreground-muted hover:text-foreground cursor-pointer"
              >
                <RefreshCw size={12} />
              </button>

              <button
                type="button"
                onClick={() => setShowConsole((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-geist font-semibold cursor-pointer ${
                  showConsole || errorCount > 0
                    ? errorCount > 0
                      ? 'border-accent-red/40 bg-accent-red/10 text-accent-red'
                      : 'border-accent/40 bg-accent/15 text-accent'
                    : 'border-line bg-surface-muted text-foreground-muted hover:text-foreground'
                }`}
              >
                <Terminal size={11} />
                <span>Console</span>
                {consoleEntries.length > 0 && (
                  <span className="px-1 rounded-full bg-white/10 text-[9px]">{consoleEntries.length}</span>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 bg-[#040508] flex justify-center overflow-auto p-2">
              <iframe
                key={previewKey}
                ref={previewIframeRef}
                title={`Live Preview — ${problem.title}`}
                sandbox="allow-scripts"
                srcDoc={previewSrcDoc}
                style={{ width: VIEWPORT_WIDTH[viewport] }}
                className="h-full max-w-full rounded-xl border border-line bg-[#06070b] transition-all duration-200"
              />
            </div>

            {showConsole && (
              <div className="h-36 border-t border-line bg-[#08090e] flex flex-col shrink-0">
                <div className="px-3 py-1 border-b border-line flex items-center justify-between text-[10px] font-geist uppercase tracking-wider text-foreground-muted">
                  <span>Sandbox Console</span>
                  <button
                    type="button"
                    onClick={() => setConsoleEntries([])}
                    className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                  >
                    <Trash2 size={11} />
                    <span>Clear</span>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2 font-geist text-[11px] flex flex-col gap-1">
                  {consoleEntries.length === 0 ? (
                    <span className="text-text-tertiary italic">No console output yet.</span>
                  ) : (
                    consoleEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className={`px-2 py-0.5 rounded ${
                          entry.level === 'error'
                            ? 'bg-accent-red/10 text-accent-red'
                            : entry.level === 'warn'
                              ? 'bg-accent-amber/10 text-accent-amber'
                              : 'text-foreground/85'
                        }`}
                      >
                        <span className="opacity-60 mr-2 uppercase text-[9px]">[{entry.level}]</span>
                        <span className="whitespace-pre-wrap break-words">{entry.message}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <Modal
        isOpen={confirmLoadSolution}
        onCancel={() => setConfirmLoadSolution(false)}
        title="Load Reference Solution?"
        message="This will replace your current HTML, CSS, and JavaScript in the sandbox with the reference solution."
        confirmLabel="Load Solution"
        onConfirm={handleLoadSolution}
      />
    </div>
  )
}
