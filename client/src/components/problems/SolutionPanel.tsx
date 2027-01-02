import React, { useState, useEffect, Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import {
  Lock,
  Eye,
  Cpu,
  HardDrive,
  ArrowRight,
  ShieldCheck,
  Lightbulb,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react'
import type { SolutionApproach } from '@/types/problem'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { formatComplexityDisplay } from '@/utils/complexity'

const Editor = lazy(() => import('@monaco-editor/react'))

interface SolutionPanelProps {
  readonly solution: string
  readonly approaches?: readonly SolutionApproach[]
  readonly patternTag: string
  readonly patternExplanation: string
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
  readonly complexityExplanation?: string
  readonly isSolved: boolean
  readonly hasAttempted: boolean
  readonly hasRecordedSubmission?: boolean
  readonly hasExplicitlyGivenUp?: boolean
  readonly onExplicitGiveUp?: () => void
  readonly onSolutionRevealed?: () => void
}

export const SolutionPanel = ({
  solution,
  approaches,
  patternTag,
  patternExplanation,
  optimalTimeComplexity,
  optimalSpaceComplexity,
  complexityExplanation,
  isSolved,
  hasAttempted,
  hasRecordedSubmission,
  hasExplicitlyGivenUp = false,
  onExplicitGiveUp,
  onSolutionRevealed,
}: SolutionPanelProps): React.JSX.Element => {
  const [isRevealed, setIsRevealed] = useState(false)
  const [confirmGiveUp, setConfirmGiveUp] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const hasApproaches = Boolean(approaches && approaches.length > 0)
  const [prevSolution, setPrevSolution] = useState(solution)
  const [prevApproaches, setPrevApproaches] = useState(approaches)

  if (solution !== prevSolution || approaches !== prevApproaches) {
    setPrevSolution(solution)
    setPrevApproaches(approaches)
    setActiveIndex(0)
    setCopied(false)
  }

  const canUnlockSolution =
    isSolved || Boolean(hasRecordedSubmission ?? hasAttempted) || hasExplicitlyGivenUp

  if (!canUnlockSolution) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-white/10 bg-white/[0.02] p-3">
        <div className="flex items-center gap-2.5 text-text-tertiary">
          <Lock size={12} className="opacity-60 shrink-0" />
          <span className="text-[10px] font-bold uppercase tracking-widest font-geist opacity-70">
            Record a submission or explicitly give up to unlock the worked solution.
          </span>
        </div>
        {onExplicitGiveUp && !confirmGiveUp && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmGiveUp(true)}
            className="self-start h-8 px-3 text-accent-amber font-geist text-[10px] font-bold uppercase tracking-widest border border-accent-amber/25 hover:bg-accent-amber/10"
          >
            Give up &amp; unlock solution
          </Button>
        )}
        {onExplicitGiveUp && confirmGiveUp && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-text-secondary">
              This seals your independent attempt before showing the solution.
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConfirmGiveUp(false)
                onExplicitGiveUp()
                setIsRevealed(true)
                onSolutionRevealed?.()
              }}
              className="h-7 px-2.5 text-accent-amber border border-accent-amber/35 text-[10px] uppercase tracking-wider"
            >
              Confirm give up
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmGiveUp(false)}
              className="h-7 px-2 text-[10px]"
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    )
  }

  if (!isSolved && !isRevealed) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setIsRevealed(true)
            onSolutionRevealed?.()
          }}
          className="min-h-11 sm:min-h-0 px-4 sm:px-3 text-accent-blue font-geist text-[10px] font-bold uppercase tracking-widest self-start border border-accent-blue/20 hover:bg-accent-blue/10"
        >
          <Eye size={12} className="mr-2" /> Reveal solution
        </Button>
      </div>
    )
  }

  const safeIndex = hasApproaches ? Math.min(activeIndex, approaches!.length - 1) : 0
  const activeApproach = hasApproaches ? approaches![safeIndex] : null
  const displayedCode = activeApproach ? activeApproach.code : solution

  const handleCopyCode = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(displayedCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {hasApproaches && approaches ? (
        <>
          {/* Approach Progression Tabs */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-text-primary text-[10px] font-bold uppercase tracking-[0.2em] font-geist opacity-60">
                Solution Progression
              </span>
              <span className="text-text-tertiary text-[10px] font-bold uppercase tracking-wider font-geist">
                Step {safeIndex + 1} of {approaches.length}
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Solution approaches"
            >
              {approaches.map((approach, idx) => {
                const isActive = idx === safeIndex
                const isOptimal = idx === approaches.length - 1 && approaches.length > 1
                return (
                  <React.Fragment key={approach.name}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveIndex(idx)
                        setCopied(false)
                      }}
                      className={`min-h-11 sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-full text-[11px] font-semibold font-geist transition-all cursor-pointer border flex items-center gap-1.5 ${
                        isActive
                          ? isOptimal
                            ? 'bg-accent-green/15 text-accent-green border-accent-green/40 shadow-glow-sm'
                            : 'bg-accent-blue/15 text-accent-blue border-accent-blue/40 shadow-glow-sm'
                          : 'bg-surface-muted/40 text-foreground-muted border-line hover:text-foreground hover:bg-surface-elevated/60'
                      }`}
                    >
                      <span className="text-[10px] font-mono opacity-70">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{approach.name}</span>
                      {isOptimal && <Sparkles size={11} className="shrink-0" />}
                    </button>
                    {idx < approaches.length - 1 && (
                      <ArrowRight size={12} className="hidden sm:inline text-text-tertiary opacity-40 shrink-0" />
                    )}
                  </React.Fragment>
                )
              })}
            </div>
          </div>

          {/* Side-by-Side Complexity Comparison */}
          {approaches.length > 1 && (
            <Card className="bg-surface-elevated/50 border-line p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-1">
                <span className="text-text-tertiary text-[10px] font-bold tracking-widest uppercase font-geist">
                  Complexity Trade-Offs
                </span>
                <span className="text-[10px] text-foreground-muted font-geist">
                  Tap an approach to inspect
                </span>
              </div>

              {/* Mobile Card List */}
              <div className="flex flex-col gap-2 sm:hidden">
                {approaches.map((approach, idx) => {
                  const isActive = idx === safeIndex
                  const isOptimal = idx === approaches.length - 1
                  return (
                    <button
                      key={approach.name}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx)
                        setCopied(false)
                      }}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer flex flex-col gap-1.5 ${
                        isActive
                          ? 'bg-accent-blue/[0.08] border-accent-blue/35 text-foreground'
                          : 'bg-surface-muted/30 border-line/60 text-text-secondary hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                        <span className="font-mono text-[10px] text-text-tertiary">{idx + 1}.</span>
                        <span>{approach.name}</span>
                        {isOptimal && (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent-green/10 text-accent-green border border-accent-green/25 font-geist">
                            Optimal
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                        <span className="text-accent-blue">
                          <span className="text-text-tertiary font-geist text-[10px] uppercase mr-1">Time:</span>
                          {formatComplexityDisplay(approach.timeComplexity)}
                        </span>
                        <span className="text-accent-purple">
                          <span className="text-text-tertiary font-geist text-[10px] uppercase mr-1">Space:</span>
                          {formatComplexityDisplay(approach.spaceComplexity)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-line/70 text-[10px] uppercase tracking-wider text-text-tertiary font-geist">
                      <th className="py-1.5 px-2 font-bold">Approach</th>
                      <th className="py-1.5 px-2 font-bold">Time</th>
                      <th className="py-1.5 px-2 font-bold">Space</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approaches.map((approach, idx) => {
                      const isActive = idx === safeIndex
                      const isOptimal = idx === approaches.length - 1
                      return (
                        <tr
                          key={approach.name}
                          onClick={() => {
                            setActiveIndex(idx)
                            setCopied(false)
                          }}
                          className={`border-b border-line/40 last:border-b-0 cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-accent-blue/[0.08] text-foreground'
                              : 'text-text-secondary hover:bg-white/[0.02]'
                          }`}
                        >
                          <td className="py-2 px-2 font-medium">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-text-tertiary">
                                {idx + 1}.
                              </span>
                              <span>{approach.name}</span>
                              {isOptimal && (
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent-green/10 text-accent-green border border-accent-green/25 font-geist">
                                  Optimal
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-accent-blue whitespace-nowrap">
                            {formatComplexityDisplay(approach.timeComplexity)}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-accent-purple whitespace-nowrap">
                            {formatComplexityDisplay(approach.spaceComplexity)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Active Approach Intuition & Complexity Badges */}
          {activeApproach && (
            <Card className="bg-surface-elevated/60 border-line p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-accent-blue">
                  <Lightbulb size={13} />
                  <span className="text-[10px] font-bold uppercase tracking-widest font-geist">
                    Intuition
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-blue/10 border border-accent-blue/25 text-accent-blue font-mono text-[11px] font-semibold">
                    <Cpu size={11} />
                    <span>{formatComplexityDisplay(activeApproach.timeComplexity)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-purple/10 border border-accent-purple/25 text-accent-purple font-mono text-[11px] font-semibold">
                    <HardDrive size={11} />
                    <span>{formatComplexityDisplay(activeApproach.spaceComplexity)}</span>
                  </span>
                </div>
              </div>
              <p className="text-text-secondary text-xs leading-relaxed">
                {activeApproach.intuition}
              </p>

              {/* Key Invariant Callout */}
              <div className="rounded-lg border border-accent-amber/25 bg-accent-amber/[0.04] p-3 flex gap-2.5">
                <ShieldCheck size={14} className="text-accent-amber shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent-amber font-geist">
                    Key Invariant
                  </span>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    {activeApproach.keyInvariant}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </>
      ) : (
        <div className="flex items-center justify-between px-1 mb-1">
          <h3 className="text-text-primary text-[10px] font-bold uppercase tracking-[0.2em] font-geist opacity-60">
            Verified Reference Solution
          </h3>
          <span className="text-accent-blue text-[9px] font-bold uppercase tracking-widest bg-accent-blue/10 px-2 py-0.5 rounded border border-accent-blue/20 font-geist">
            Optimization: Primary
          </span>
        </div>
      )}

      {/* Code Viewer */}
      <div className="rounded-xl overflow-hidden border border-white/5 shadow-inner flex flex-col">
        <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 sm:py-2 bg-[#0d0d0d] border-b border-white/5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary font-geist truncate">
            {activeApproach ? activeApproach.name : 'Reference Implementation'}
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex min-h-11 sm:min-h-0 items-center gap-1.5 px-3 sm:px-2 py-1 sm:py-0.5 rounded text-[10px] font-bold uppercase tracking-wider font-geist text-foreground-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check size={11} className="text-accent-green" />
                <span className="text-accent-green">Copied</span>
              </>
            ) : (
              <>
                <Copy size={11} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <div style={{ height: '260px' }}>
          <Suspense fallback={<div className="w-full h-full bg-bg-primary" />}>
            <Editor
              height="260px"
              language="javascript"
              value={displayedCode}
              theme="vs-dark"
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 12,
                fontFamily: 'Geist Mono, monospace',
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                wordWrap: isMobile ? 'on' : 'off',
                scrollbar: {
                  vertical: 'auto',
                  horizontal: 'auto',
                  verticalScrollbarSize: 4,
                  horizontalScrollbarSize: 4,
                },
                padding: { top: 14, bottom: 14 },
              }}
              onMount={(_, monaco) => {
                monaco.editor.defineTheme('app-dark-terminal', {
                  base: 'vs-dark',
                  inherit: true,
                  rules: [],
                  colors: {
                    'editor.background': '#0a0a0a',
                    'editor.lineHighlightBackground': '#121212',
                  },
                })
                monaco.editor.setTheme('app-dark-terminal')
              }}
            />
          </Suspense>
        </div>
      </div>

      {/* Optimal Complexity Summary (shown for single-solution problems, or if complexityExplanation exists) */}
      {!hasApproaches && (optimalTimeComplexity || optimalSpaceComplexity) && (
        <Card className="bg-surface-elevated/60 border-line p-4 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-text-tertiary text-[10px] font-bold tracking-widest uppercase font-geist mr-1">
              Optimal Complexity
            </span>
            {optimalTimeComplexity && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-blue/10 border border-accent-blue/25 text-accent-blue font-mono text-[11px] font-semibold">
                <Cpu size={11} />
                <span>Time: {formatComplexityDisplay(optimalTimeComplexity)}</span>
              </span>
            )}
            {optimalSpaceComplexity && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-purple/10 border border-accent-purple/25 text-accent-purple font-mono text-[11px] font-semibold">
                <HardDrive size={11} />
                <span>Space: {formatComplexityDisplay(optimalSpaceComplexity)}</span>
              </span>
            )}
          </div>
          {complexityExplanation && (
            <p className="text-text-secondary text-xs leading-relaxed">
              {complexityExplanation}
            </p>
          )}
        </Card>
      )}

      <Card className="bg-accent-purple/[0.03] border-accent-purple/20 p-5 group/sol">
        <Link
          to={`/patterns/${encodeURIComponent(patternTag)}`}
          className="text-accent-purple text-[10px] font-bold tracking-widest uppercase mb-2 block hover:underline font-geist"
        >
          Logical Pattern: {patternTag}
        </Link>
        <p className="text-text-secondary text-xs leading-relaxed font-medium transition-colors duration-300 group-hover/sol:text-text-primary">
          {patternExplanation}
        </p>
      </Card>
    </div>
  )
}
