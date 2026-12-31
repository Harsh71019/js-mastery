import React from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Gauge,
  Plus,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react'
import type { StressCounterexample, StressTestReport } from '@/runner/stressRunner'

interface StressTestPanelProps {
  readonly report: StressTestReport | null
  readonly isRunning: boolean
  readonly onRerun: () => void
  readonly onClose: () => void
  readonly onAddCounterexample?: (counterexample: StressCounterexample) => void
}

const formatCompact = (value: unknown): string => {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  try {
    const raw = JSON.stringify(value)
    if (raw.length > 260) {
      return `${raw.slice(0, 240)}…`
    }
    return raw
  } catch {
    return String(value)
  }
}

export const StressTestPanel: React.FC<StressTestPanelProps> = ({
  report,
  isRunning,
  onRerun,
  onClose,
  onAddCounterexample,
}) => {
  if (!isRunning && !report) return null

  if (isRunning) {
    return (
      <div
        role="status"
        className="flex items-center justify-between gap-3 px-4 py-2.5 bg-accent-purple/[0.07] border-b border-accent-purple/25 shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-3.5 h-3.5 border-2 border-accent-purple/30 border-t-accent-purple rounded-full animate-spin shrink-0" />
          <span className="text-xs font-geist font-semibold text-accent-purple truncate">
            Running boundary fuzzer &amp; large-N stress suite…
          </span>
        </div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-foreground-muted shrink-0">
          Sandboxed Oracle
        </span>
      </div>
    )
  }

  if (!report) return null

  const badgeConfig = (() => {
    switch (report.verdict) {
      case 'Passed':
        return {
          label: 'Edge & Stress Passed',
          icon: <CheckCircle2 size={13} />,
          className: 'text-accent-green bg-accent-green/10 border-accent-green/35',
          containerBorder: 'border-accent-green/25 bg-accent-green/[0.04]',
        }
      case 'Counterexample Found':
        return {
          label: 'Counterexample Found',
          icon: <XCircle size={13} />,
          className: 'text-accent-red bg-accent-red/10 border-accent-red/35',
          containerBorder: 'border-accent-red/25 bg-accent-red/[0.04]',
        }
      case 'TLE Warning':
      case 'Time Limit Exceeded':
        return {
          label: report.verdict === 'Time Limit Exceeded' ? 'Time Limit Exceeded' : 'O(N²) TLE Warning',
          icon: <AlertTriangle size={13} />,
          className: 'text-accent-purple bg-accent-purple/15 border-accent-purple/40',
          containerBorder: 'border-accent-purple/30 bg-accent-purple/[0.05]',
        }
      case 'Unsupported':
        return {
          label: 'Fuzzer Unavailable',
          icon: <FlaskConical size={13} />,
          className: 'text-foreground-muted bg-surface-elevated border-line',
          containerBorder: 'border-line bg-surface-muted/60',
        }
      default:
        return {
          label: 'Stress Run Error',
          icon: <AlertTriangle size={13} />,
          className: 'text-accent-amber bg-accent-amber/10 border-accent-amber/35',
          containerBorder: 'border-accent-amber/25 bg-accent-amber/[0.04]',
        }
    }
  })()

  return (
    <div
      role="region"
      aria-label="Stress and Edge Test Results"
      className={`border-b ${badgeConfig.containerBorder} px-4 py-2.5 shrink-0 flex flex-col gap-2 max-h-56 overflow-y-auto`}
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider font-geist ${badgeConfig.className}`}
          >
            {badgeConfig.icon}
            <span>{badgeConfig.label}</span>
          </span>

          {report.verdict !== 'Unsupported' && report.verdict !== 'Error' && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-foreground-muted">
              <span className="px-2 py-0.5 rounded-full bg-surface-elevated/80 border border-line">
                Edge {report.passedEdgeCases}/{report.totalEdgeCases}
              </span>
              {report.totalStressCases > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-surface-elevated/80 border border-line">
                  Stress {report.passedStressCases}/{report.totalStressCases}
                </span>
              )}
              {report.maxUserStressMs > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-elevated/80 border border-line">
                  <Gauge size={10} className="text-accent-purple" />
                  <span>
                    Peak {report.maxUserStressMs.toFixed(1)}ms
                    {report.maxRefStressMs > 0 ? ` (ref ${report.maxRefStressMs.toFixed(1)}ms)` : ''}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRerun}
            title="Re-run Stress & Edge Test"
            className="p-1 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface-elevated/70 transition-colors cursor-pointer"
            aria-label="Re-run Stress and Edge Test"
          >
            <RotateCcw size={12} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Dismiss Stress & Edge results"
            className="p-1 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface-elevated/70 transition-colors cursor-pointer"
            aria-label="Dismiss Stress and Edge results"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Unsupported or Compile/Runtime Error */}
      {report.unsupportedReason && (
        <p className="text-[11px] font-geist text-foreground-muted">{report.unsupportedReason}</p>
      )}
      {report.errorMessage && (
        <p className="text-[11px] font-mono text-accent-amber break-words">{report.errorMessage}</p>
      )}

      {/* Passed Summary */}
      {report.verdict === 'Passed' && (
        <p className="text-[11px] font-geist text-accent-green/90">
          Passed {report.passedEdgeCases} generated boundary &amp; fuzz cases
          {report.passedStressCases > 0
            ? ` plus ${report.passedStressCases} large-N stress inputs without TLE.`
            : '.'}
        </p>
      )}

      {/* Smallest Failing Counterexample */}
      {report.smallestCounterexample && (
        <div className="rounded-lg border border-accent-red/25 bg-[#09090b] p-2.5 flex flex-col gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-geist font-bold text-accent-red uppercase tracking-wider text-[10px]">
              Smallest Counterexample · {report.smallestCounterexample.label}
            </span>
            {onAddCounterexample && report.smallestCounterexample.category !== 'stress' && (
              <button
                type="button"
                onClick={() => onAddCounterexample(report.smallestCounterexample!)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-accent-blue/35 bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/20 text-[10px] font-geist font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Plus size={10} />
                <span>Add to Testcases</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-[64px_1fr] gap-x-2 gap-y-1 font-mono text-[11px]">
            <span className="text-foreground-muted">Input</span>
            <span className="text-foreground break-all">
              {formatCompact(report.smallestCounterexample.input)}
            </span>
            <span className="text-foreground-muted">Expected</span>
            <span className="text-accent-green break-all">
              {formatCompact(report.smallestCounterexample.expected)}
            </span>
            <span className="text-foreground-muted">
              {report.smallestCounterexample.error ? 'Error' : 'Actual'}
            </span>
            <span className="text-accent-red break-all">
              {report.smallestCounterexample.error
                ? report.smallestCounterexample.error
                : formatCompact(report.smallestCounterexample.actual)}
            </span>
          </div>
        </div>
      )}

      {/* TLE / O(N²) Timing Warning */}
      {report.tleWarning && (
        <div className="rounded-lg border border-accent-purple/35 bg-accent-purple/10 p-2.5 flex flex-col gap-1 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-geist font-bold text-accent-purple uppercase tracking-wider text-[10px]">
              {report.tleWarning.timedOut
                ? `Timed Out on ${report.tleWarning.label}`
                : `Potential O(N²) Bottleneck · ${report.tleWarning.label}`}
            </span>
            <span className="font-mono text-[10px] text-accent-purple">
              {report.tleWarning.timedOut
                ? `>${(report.tleWarning.userDurationMs / 1000).toFixed(1)}s`
                : `${report.tleWarning.userDurationMs}ms vs ${report.tleWarning.refDurationMs}ms ref (${report.tleWarning.slowdownRatio}× slower)`}
            </span>
          </div>
          <p className="font-geist text-foreground-muted leading-snug">
            {report.tleWarning.timedOut
              ? 'Execution exceeded the stress time limit. Check for infinite loops or quadratic/exponential growth on large inputs.'
              : 'Your solution ran significantly slower than the optimal reference on large N. Watch for nested loops, repeated array scans, or O(N) operations inside a loop.'}
          </p>
        </div>
      )}
    </div>
  )
}
