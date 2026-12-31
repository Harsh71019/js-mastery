import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  BatteryCharging,
  BookOpen,
  Code2,
  GitCompare,
  Hourglass,
  Layers,
  Play,
  Repeat,
  Scale,
  ShieldAlert,
  Timer,
  Wrench,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import type { TelemetryDashboardData } from '@/hooks/useTelemetryDashboard'

const formatMs = (ms: number | null | undefined): string => {
  if (typeof ms !== 'number' || ms <= 0) return '—'
  const totalSec = Math.round(ms / 1000)
  if (totalSec < 60) return `${totalSec}s`
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ${mins % 60}m`
}

const MODE_LABELS: Record<string, string> = {
  coding: 'Coding',
  debug: 'Debug',
  mcq: 'MCQ',
  trick: 'Trick',
  ui: 'UI Sandbox',
  flash_drill: 'Flash Drill',
}

interface TelemetryDiagnosticPanelsProps {
  readonly data: TelemetryDashboardData
}

export const TelemetryDiagnosticPanels = ({
  data,
}: TelemetryDiagnosticPanelsProps): React.JSX.Element => {
  const navigate = useNavigate()
  const {
    phaseTiming,
    failureSplit,
    confidenceCalibration,
    codeChurn,
    learningAidRoi,
    practiceVsRecall,
    abandonedQueue,
    persistence,
    convergence,
    fatigueCurve,
    jsIdioms,
    consoleLogsLeftCount,
    modeBreakdown,
  } = data

  const totalConv =
    (convergence?.oneShotCount ?? 0) +
    (convergence?.steadyCount ?? 0) +
    (convergence?.thrashingCount ?? 0)

  const maxIdiom = Math.max(1, ...(jsIdioms ?? []).map((i) => i.count))

  return (
    <div className="flex flex-col gap-8 relative z-10">
      {/* Row A: 3-Phase Solve Breakdown + Persistence & Debugging Diagnostics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Timer size={16} />}
            title="3-Phase Solve Allocation"
            accent="blue"
            meta="Plan → Draft → Debug"
          />
          <Card className="p-5 flex flex-col gap-4">
            {!phaseTiming || phaseTiming.overall.sampleCount === 0 ? (
              <div className="py-8 text-center text-xs text-text-tertiary font-geist">
                Complete solved coding sessions to break down Planning, Drafting, and Debugging time.
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[11px] font-geist">
                    <span className="font-bold uppercase tracking-wider text-text-secondary">
                      Overall ({phaseTiming.overall.sampleCount} solves)
                    </span>
                    <span className="font-mono text-text-tertiary tnum">
                      Plan {phaseTiming.overall.planPct}% · Draft {phaseTiming.overall.draftPct}% · Debug {phaseTiming.overall.debugPct}%
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-white/5 overflow-hidden flex">
                    <div
                      className="bg-accent-purple h-full"
                      style={{ width: `${phaseTiming.overall.planPct}%` }}
                      title={`Plan: ${formatMs(phaseTiming.overall.planMs)}`}
                    />
                    <div
                      className="bg-accent-blue h-full"
                      style={{ width: `${phaseTiming.overall.draftPct}%` }}
                      title={`Draft: ${formatMs(phaseTiming.overall.draftMs)}`}
                    />
                    <div
                      className="bg-accent-amber h-full"
                      style={{ width: `${phaseTiming.overall.debugPct}%` }}
                      title={`Debug: ${formatMs(phaseTiming.overall.debugMs)}`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div className="rounded-xl bg-accent-purple/10 border border-accent-purple/25 p-2.5">
                      <div className="text-[9px] uppercase font-bold text-accent-purple font-geist">Plan</div>
                      <div className="font-mono font-bold text-text-primary tnum">{formatMs(phaseTiming.overall.planMs)}</div>
                    </div>
                    <div className="rounded-xl bg-accent-blue/10 border border-accent-blue/25 p-2.5">
                      <div className="text-[9px] uppercase font-bold text-accent-blue font-geist">Draft</div>
                      <div className="font-mono font-bold text-text-primary tnum">{formatMs(phaseTiming.overall.draftMs)}</div>
                    </div>
                    <div className="rounded-xl bg-accent-amber/10 border border-accent-amber/25 p-2.5">
                      <div className="text-[9px] uppercase font-bold text-accent-amber font-geist">Debug</div>
                      <div className="font-mono font-bold text-text-primary tnum">{formatMs(phaseTiming.overall.debugMs)}</div>
                    </div>
                  </div>
                </div>

                {/* By Difficulty Mini Bars */}
                <div className="border-t border-white/10 pt-3 flex flex-col gap-2.5">
                  {phaseTiming.byDifficulty.map((row) => (
                    <div key={row.difficulty} className="flex items-center gap-3 text-[11px]">
                      <span className="w-14 font-geist font-bold text-text-secondary">{row.difficulty}</span>
                      {row.sampleCount === 0 ? (
                        <span className="text-text-tertiary font-mono text-[10px]">No solves yet</span>
                      ) : (
                        <>
                          <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden flex">
                            <div className="bg-accent-purple h-full" style={{ width: `${row.planPct}%` }} />
                            <div className="bg-accent-blue h-full" style={{ width: `${row.draftPct}%` }} />
                            <div className="bg-accent-amber h-full" style={{ width: `${row.debugPct}%` }} />
                          </div>
                          <span className="w-32 text-right font-mono text-[10px] text-text-tertiary tnum">
                            {row.planPct}/{row.draftPct}/{row.debugPct}%
                          </span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Hourglass size={16} />}
            title="Persistence, Stalls & Recovery"
            accent="amber"
            meta="Grit & debugging speed"
          />
          <Card className="p-5 flex flex-col gap-4 justify-between">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">1st Hint Threshold</div>
                <div className="text-base font-bold font-mono text-accent-amber tnum mt-0.5">
                  {formatMs(persistence?.medianFirstHintMs)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Solution Peek Wait</div>
                <div className="text-base font-bold font-mono text-accent-red tnum mt-0.5">
                  {formatMs(persistence?.medianSolutionPeekMs)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Error → Fix Time</div>
                <div className="text-base font-bold font-mono text-accent-green tnum mt-0.5">
                  {formatMs(persistence?.avgErrorRecoveryMs)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Avg Longest Pause</div>
                <div className="text-base font-bold font-mono text-text-primary tnum mt-0.5">
                  {formatMs(persistence?.avgLongestPauseMs)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Stalls (&gt;25s)</div>
                <div className="text-base font-bold font-mono text-accent-purple tnum mt-0.5">
                  {persistence?.totalStalls ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Avg Runs → Pass</div>
                <div className="text-base font-bold font-mono text-accent-blue tnum mt-0.5">
                  {convergence?.avgRunsToPass ?? '—'}
                </div>
              </div>
            </div>

            {/* Run Convergence Distribution */}
            <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[10px] font-geist uppercase tracking-wider text-text-tertiary font-bold">
                <span>Run-to-Run Convergence</span>
                <span className="font-mono">{totalConv} tracked</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-accent-green/25 bg-accent-green/10 py-2">
                  <div className="text-[9px] uppercase font-bold text-accent-green font-geist">One-Shot</div>
                  <div className="font-mono font-bold text-text-primary tnum">{convergence?.oneShotCount ?? 0}</div>
                </div>
                <div className="rounded-xl border border-accent-blue/25 bg-accent-blue/10 py-2">
                  <div className="text-[9px] uppercase font-bold text-accent-blue font-geist">Steady</div>
                  <div className="font-mono font-bold text-text-primary tnum">{convergence?.steadyCount ?? 0}</div>
                </div>
                <div className="rounded-xl border border-accent-red/25 bg-accent-red/10 py-2">
                  <div className="text-[9px] uppercase font-bold text-accent-red font-geist">Thrashing</div>
                  <div className="font-mono font-bold text-text-primary tnum">{convergence?.thrashingCount ?? 0}</div>
                </div>
              </div>
            </div>
          </Card>
        </section>
      </div>

      {/* Row B: Edge-Case vs Core-Logic Failure Split + Confidence Calibration */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<ShieldAlert size={16} />}
            title="Edge-Case vs. Core-Logic Failures"
            accent="purple"
            meta={failureSplit?.classifiedTotal ? `${failureSplit.classifiedTotal} failed submits` : 'Test failure depth'}
          />
          <Card className="p-5 flex flex-col gap-4">
            {!failureSplit || failureSplit.classifiedTotal === 0 ? (
              <div className="py-8 text-center text-xs text-text-tertiary font-geist">
                Failed submissions with test counts will classify Core Logic vs. Edge-Case misses here.
              </div>
            ) : (
              <>
                <div className="h-3 w-full rounded-full bg-white/5 overflow-hidden flex">
                  <div
                    className="bg-accent-red h-full"
                    style={{ width: `${failureSplit.coreLogicRate}%` }}
                    title={`Core Logic: ${failureSplit.coreLogicRate}%`}
                  />
                  <div
                    className="bg-accent-amber h-full"
                    style={{ width: `${failureSplit.midTestRate}%` }}
                    title={`Partial Logic: ${failureSplit.midTestRate}%`}
                  />
                  <div
                    className="bg-accent-purple h-full"
                    style={{ width: `${failureSplit.edgeCaseRate}%` }}
                    title={`Edge Case: ${failureSplit.edgeCaseRate}%`}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-2xl border border-accent-red/25 bg-accent-red/5 p-3">
                    <div className="text-[9px] uppercase font-bold text-accent-red font-geist">Core Logic</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{failureSplit.coreLogicRate}%</div>
                    <div className="text-[10px] text-text-tertiary font-mono">{failureSplit.coreLogicCount} fails</div>
                  </div>
                  <div className="rounded-2xl border border-accent-amber/25 bg-accent-amber/5 p-3">
                    <div className="text-[9px] uppercase font-bold text-accent-amber font-geist">Mid-Suite</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{failureSplit.midTestRate}%</div>
                    <div className="text-[10px] text-text-tertiary font-mono">{failureSplit.midTestCount} fails</div>
                  </div>
                  <div className="rounded-2xl border border-accent-purple/25 bg-accent-purple/5 p-3">
                    <div className="text-[9px] uppercase font-bold text-accent-purple font-geist">Edge Cases</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{failureSplit.edgeCaseRate}%</div>
                    <div className="text-[10px] text-text-tertiary font-mono">{failureSplit.edgeCaseCount} fails</div>
                  </div>
                </div>
                <div className="text-[11px] text-text-secondary font-geist flex items-center justify-between border-t border-white/10 pt-3">
                  <span>Average tests passed on failed submissions</span>
                  <span className="font-mono font-bold text-text-primary tnum">{failureSplit.avgPassedPctOnFail}%</span>
                </div>
              </>
            )}
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Scale size={16} />}
            title="Confidence Calibration Matrix"
            accent="green"
            meta={confidenceCalibration?.totalRated ? `${confidenceCalibration.calibrationScore}% calibrated` : 'Self-rating vs reality'}
          />
          <Card className="p-5 flex flex-col gap-4">
            {!confidenceCalibration || confidenceCalibration.totalRated === 0 ? (
              <div className="py-8 text-center text-xs text-text-tertiary font-geist">
                Rate your confidence after solving problems to detect false confidence or impostor syndrome.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl border border-accent-green/25 bg-accent-green/5 p-2.5">
                    <div className="text-[9px] uppercase font-bold text-accent-green font-geist">Calibrated</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{confidenceCalibration.calibratedCount}</div>
                  </div>
                  <div className="rounded-2xl border border-accent-red/25 bg-accent-red/5 p-2.5">
                    <div className="text-[9px] uppercase font-bold text-accent-red font-geist">False Conf.</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{confidenceCalibration.falseConfidenceCount}</div>
                  </div>
                  <div className="rounded-2xl border border-accent-blue/25 bg-accent-blue/5 p-2.5">
                    <div className="text-[9px] uppercase font-bold text-accent-blue font-geist">Under-Conf.</div>
                    <div className="text-lg font-bold font-mono text-text-primary tnum">{confidenceCalibration.underConfidentCount}</div>
                  </div>
                </div>
                <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
                  {confidenceCalibration.byLevel.map((row) => (
                    <div key={row.level} className="flex items-center justify-between text-xs font-mono">
                      <span className="capitalize font-geist font-bold text-text-secondary w-20">{row.level}</span>
                      <span className="text-text-tertiary tnum">{row.count}×</span>
                      <span className="text-accent-green tnum">{row.soloRate}% solo</span>
                      <span className="text-text-secondary tnum">{formatMs(row.avgSolveMs)}</span>
                      <span className="text-accent-amber tnum">
                        {row.recallSuccessRate !== null ? `${row.recallSuccessRate}% recall` : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </section>
      </div>

      {/* Row C: Code Churn & Backtrack + Learning Aid ROI + Practice vs Recall */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="flex flex-col gap-4">
          <SectionHeader icon={<Wrench size={16} />} title="Code Churn & Editing" accent="blue" />
          <Card className="p-5 flex flex-col gap-3 flex-1 justify-between">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Churn Ratio</div>
                <div className="text-lg font-bold font-mono text-text-primary tnum">
                  {codeChurn?.avgChurnRatio ? `${codeChurn.avgChurnRatio}×` : '—'}
                </div>
                <div className="text-[10px] text-text-tertiary">keys / final char</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Backtrack %</div>
                <div className="text-lg font-bold font-mono text-accent-amber tnum">
                  {codeChurn ? `${codeChurn.avgBacktrackPct}%` : '—'}
                </div>
                <div className="text-[10px] text-text-tertiary">deleted / typed</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Peak / Final</div>
                <div className="text-base font-bold font-mono text-accent-blue tnum">
                  {codeChurn?.avgPeakToFinalRatio ? `${codeChurn.avgPeakToFinalRatio}×` : '—'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Undos / Avg LOC</div>
                <div className="text-base font-bold font-mono text-accent-purple tnum">
                  {codeChurn?.totalUndos ?? 0} / {codeChurn?.avgCodeLines ?? 0}
                </div>
              </div>
            </div>
            <div className="text-[10px] font-mono text-text-tertiary flex justify-between border-t border-white/10 pt-2.5">
              <span>Typed: {(codeChurn?.totalCharsTyped ?? 0).toLocaleString()}</span>
              <span>Deleted: {(codeChurn?.totalCharsDeleted ?? 0).toLocaleString()}</span>
            </div>
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader icon={<BookOpen size={16} />} title="Learning Aid ROI" accent="amber" />
          <Card className="p-5 flex flex-col gap-3 flex-1 justify-between">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Pure Coding %</div>
                <div className="text-lg font-bold font-mono text-accent-green tnum">
                  {learningAidRoi?.codingPct ?? 0}%
                </div>
                <div className="text-[10px] text-text-tertiary">vs. reading aids</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-muted/60 border border-line">
                <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">Notes Opened</div>
                <div className="text-lg font-bold font-mono text-text-primary tnum">
                  {learningAidRoi?.notesOpenedCount ?? 0}
                </div>
                <div className="text-[10px] text-text-tertiary">sessions</div>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/40 p-3 flex flex-col gap-1.5 text-xs">
              <div className="text-[9px] uppercase font-bold text-text-tertiary font-geist">
                Custom Test Cases → 1st-Try Pass Rate
              </div>
              <div className="flex items-center justify-between font-mono">
                <span className="text-accent-green">With Custom ({learningAidRoi?.customTestSessionsCount ?? 0})</span>
                <span className="font-bold tnum">{learningAidRoi?.firstTryRateWithCustomTests ?? 0}%</span>
              </div>
              <div className="flex items-center justify-between font-mono text-text-tertiary">
                <span>Without Custom</span>
                <span className="tnum">{learningAidRoi?.firstTryRateWithoutCustomTests ?? 0}%</span>
              </div>
            </div>
            <div className="text-[10px] font-mono text-text-tertiary flex justify-between border-t border-white/10 pt-2">
              <span>Think: {formatMs(learningAidRoi?.thinkingTimeMsTotal)}</span>
              <span>Sim: {formatMs(learningAidRoi?.simulationTimeMsTotal)}</span>
              <span>Sol: {formatMs(learningAidRoi?.solutionTimeMsTotal)}</span>
            </div>
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader icon={<Repeat size={16} />} title="Practice vs. Recall" accent="green" />
          <Card className="p-5 flex flex-col gap-3 flex-1 justify-between">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-accent-blue/5 border border-accent-blue/25">
                <div className="text-[9px] uppercase font-bold text-accent-blue font-geist">Practice</div>
                <div className="text-base font-bold font-mono text-text-primary tnum mt-0.5">
                  {formatMs(practiceVsRecall?.practice.avgSolveMs)}
                </div>
                <div className="text-[10px] text-text-tertiary font-mono">
                  {practiceVsRecall?.practice.soloRate ?? 0}% solo · {practiceVsRecall?.practice.sessions ?? 0} sess
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-accent-green/5 border border-accent-green/25">
                <div className="text-[9px] uppercase font-bold text-accent-green font-geist">Recall</div>
                <div className="text-base font-bold font-mono text-text-primary tnum mt-0.5">
                  {formatMs(practiceVsRecall?.recall.avgSolveMs)}
                </div>
                <div className="text-[10px] text-text-tertiary font-mono">
                  {practiceVsRecall?.recall.soloRate ?? 0}% solo · {practiceVsRecall?.recall.sessions ?? 0} sess
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/40 p-3 flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-text-tertiary font-geist flex items-center gap-1.5">
                <GitCompare size={12} /> Retention Speedup
              </span>
              <span
                className={`text-sm font-bold font-mono tnum ${
                  (practiceVsRecall?.speedupPct ?? 0) > 0 ? 'text-accent-green' : 'text-text-secondary'
                }`}
              >
                {practiceVsRecall?.speedupPct !== null && practiceVsRecall?.speedupPct !== undefined
                  ? `${practiceVsRecall.speedupPct > 0 ? '+' : ''}${practiceVsRecall.speedupPct}% faster`
                  : 'Need recall runs'}
              </span>
            </div>
          </Card>
        </section>
      </div>

      {/* Row D: Fatigue Curve + JS Idiom Fingerprint + Cross-Mode Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<BatteryCharging size={16} />}
            title="Session Fatigue Curve"
            accent="amber"
            meta="By daily coding load"
          />
          <Card className="p-5 flex flex-col gap-3">
            {(fatigueCurve ?? []).map((b) => (
              <div key={b.bucket} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-geist font-bold text-text-secondary">{b.bucket}</span>
                  <span className="text-text-tertiary tnum">
                    {b.sessions} sess · <strong className="text-accent-green">{b.solveRate}%</strong> solve
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-accent-green to-accent-amber transition-all"
                    style={{ width: `${b.solveRate}%` }}
                  />
                </div>
              </div>
            ))}
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Code2 size={16} />}
            title="JS Idiom Fingerprint"
            accent="purple"
            meta={consoleLogsLeftCount ? `${consoleLogsLeftCount} console.log left` : 'Constructs used'}
          />
          <Card className="p-5 flex flex-col gap-2.5">
            {!jsIdioms || jsIdioms.length === 0 ? (
              <div className="py-8 text-center text-xs text-text-tertiary font-geist">
                Accepted submissions automatically tag JS constructs (`Map`, `Set`, `for-of`, `.reduce`, etc.).
              </div>
            ) : (
              jsIdioms.slice(0, 8).map((item) => (
                <div key={item.idiom} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-text-primary font-semibold">{item.idiom}</span>
                    <span className="text-text-tertiary tnum">{item.count}×</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent-purple/80"
                      style={{ width: `${Math.round((item.count / maxIdiom) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Layers size={16} />}
            title="Cross-Mode Coverage"
            accent="blue"
            meta="All practice types"
          />
          <Card className="p-5 flex flex-col gap-2.5">
            {!modeBreakdown || modeBreakdown.length === 0 ? (
              <div className="py-8 text-center text-xs text-text-tertiary font-geist">
                Practice Coding, Debug, MCQ, Trick, UI Sandbox, and Flash Drills to track cross-mode balance.
              </div>
            ) : (
              modeBreakdown.map((m) => (
                <div
                  key={m.problemType}
                  className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/40 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Activity size={12} className="text-accent-blue" />
                    <span className="font-geist font-bold text-text-primary">
                      {MODE_LABELS[m.problemType] ?? m.problemType}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-text-secondary tnum">
                    {m.sessions} sess · {m.activeMinutes}m · <span className="text-accent-green">{m.soloRate}%</span>
                  </div>
                </div>
              ))
            )}
          </Card>
        </section>
      </div>

      {/* Row E: Unfinished / Abandoned Queue ("Graveyard") */}
      {abandonedQueue && abandonedQueue.length > 0 && (
        <section className="flex flex-col gap-4">
          <SectionHeader
            icon={<Play size={16} />}
            title="Unfinished Queue (Close the Loop)"
            accent="amber"
            meta={`${abandonedQueue.length} invested but unsolved`}
          />
          <Card className="p-4 sm:p-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-text-tertiary font-geist">
                  <th className="py-2 pr-3">Problem</th>
                  <th className="py-2 px-2">Pattern</th>
                  <th className="py-2 px-2 text-right">Time Invested</th>
                  <th className="py-2 px-2 text-right">Sessions</th>
                  <th className="py-2 px-2 text-right">Last Attempt</th>
                  <th className="py-2 pl-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {abandonedQueue.map((item) => (
                  <tr key={item.problemId} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-text-primary">{item.problemTitle}</div>
                      <div className="text-[10px] text-text-tertiary font-geist">{item.difficulty}</div>
                    </td>
                    <td className="py-2.5 px-2 text-text-secondary font-geist">{item.patternTag}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-accent-amber tnum">
                      {formatMs(item.totalActiveMs)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-text-secondary tnum">{item.attempts}</td>
                    <td className="py-2.5 px-2 text-right text-[11px] text-text-tertiary font-geist whitespace-nowrap">
                      {(() => {
                        try {
                          return formatDistanceToNow(new Date(item.lastAttemptAt), { addSuffix: true })
                        } catch {
                          return item.lastAttemptAt
                        }
                      })()}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/problem/${item.problemId}`)}
                        className="inline-flex items-center gap-1 rounded-full border border-accent-amber/30 bg-accent-amber/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-amber hover:bg-accent-amber/20 transition-colors cursor-pointer font-geist"
                      >
                        Resume →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      )}
    </div>
  )
}
