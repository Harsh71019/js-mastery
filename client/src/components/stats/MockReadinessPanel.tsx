import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Award } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import type { TelemetryDashboardData } from '@/hooks/useTelemetryDashboard'

const formatSec = (ms: number | null | undefined): string => {
  if (typeof ms !== 'number' || ms <= 0) return '—'
  const sec = Math.round(ms / 1000)
  return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`
}

interface MockReadinessPanelProps {
  readonly mockReadiness: TelemetryDashboardData['mockReadiness']
}

export const MockReadinessPanel = ({
  mockReadiness,
}: MockReadinessPanelProps): React.JSX.Element => {
  const navigate = useNavigate()

  if (!mockReadiness || mockReadiness.completedMocks === 0) {
    return (
      <Card className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/[0.01]">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wider text-accent-purple font-geist">
            Interview Pressure Telemetry
          </span>
          <p className="text-xs text-text-secondary max-w-xl">
            Complete a timed Mock Interview or OA to compare your pressure performance against casual practice and track your 5-axis hire rubric.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/mock-interview')} className="flex items-center gap-1.5">
          <span>Start Mock</span>
          <ArrowUpRight size={13} />
        </Button>
      </Card>
    )
  }

  const rubricRows = [
    { label: 'Problem Solving', score: mockReadiness.rubricAvg.problemSolving },
    { label: 'Coding Execution', score: mockReadiness.rubricAvg.codingExecution },
    { label: 'Edge-Case Rigor', score: mockReadiness.rubricAvg.edgeCaseRigor },
    { label: 'Independence', score: mockReadiness.rubricAvg.independence },
    { label: 'Time Management', score: mockReadiness.rubricAvg.timeManagement },
  ]

  return (
    <Card className="p-5 flex flex-col gap-5 bg-white/[0.01]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-accent-purple/30 bg-accent-purple/10 px-3.5 py-2">
            <div className="text-[9px] uppercase font-bold text-accent-purple font-geist">Avg Mock Score</div>
            <div className="text-xl font-bold font-mono text-text-primary tnum">
              {mockReadiness.avgOverallScore ?? '—'}/100
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-primary">
              <Award size={14} className="text-accent-amber" />
              <span>Latest: {mockReadiness.latestRecommendation ?? '—'}</span>
            </div>
            <span className="text-[11px] text-text-tertiary font-mono">
              {mockReadiness.completedMocks} completed of {mockReadiness.totalMocks} mocks
            </span>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate('/mock-interview')} className="flex items-center gap-1">
          <span>Mock Lobby</span>
          <ArrowUpRight size={12} />
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 5-Axis Rubric */}
        <div className="flex flex-col gap-2.5">
          <span className="text-[10px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
            5-Axis Hire Rubric Average
          </span>
          {rubricRows.map((r) => (
            <div key={r.label} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-secondary font-geist">{r.label}</span>
                <span className="font-mono font-bold text-text-primary tnum">{r.score}/100</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-purple"
                  style={{ width: `${Math.min(100, r.score)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Pressure vs Practice Delta + Recent Trend */}
        <div className="flex flex-col gap-4 justify-between">
          <div className="rounded-2xl border border-line bg-surface-muted/40 p-3.5 flex flex-col gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
              Timed Pressure vs. Casual Practice
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div>
                <div className="text-[10px] text-text-tertiary font-geist">Independence</div>
                <div className="text-text-primary font-bold tnum">
                  Mock {mockReadiness.pressureVsPractice.mockIndependenceScore ?? '—'}% vs Practice{' '}
                  {mockReadiness.pressureVsPractice.practiceSoloRate}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-text-tertiary font-geist">Think → Code</div>
                <div className="text-text-primary font-bold tnum">
                  Mock {formatSec(mockReadiness.pressureVsPractice.mockAvgThinkMs)} vs Practice{' '}
                  {formatSec(mockReadiness.pressureVsPractice.practiceMedianThinkMs)}
                </div>
              </div>
            </div>
          </div>

          {mockReadiness.scoreTrend.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-text-tertiary font-geist">
                Recent Score Trend
              </span>
              <div className="flex items-end gap-1.5 h-20 pt-2">
                {mockReadiness.scoreTrend.map((m) => (
                  <div
                    key={m.sessionId}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                    title={`${m.date} (${m.mode}): ${m.overallScore}/100 — ${m.hireRecommendation}`}
                  >
                    <div
                      className="w-full max-w-[26px] rounded-t bg-accent-purple/75 border border-accent-purple/40"
                      style={{ height: `${Math.max(12, m.overallScore)}%` }}
                    />
                    <span className="text-[9px] font-mono text-text-tertiary tnum">{m.overallScore}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
