import React, { useState, useMemo } from 'react'
import {
  Cpu,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  ArrowRight,
  Gauge,
} from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import { Button } from '@/components/ui/Button'
import {
  buildComplexityOptions,
  formatComplexityDisplay,
  type ComplexityGradeResult,
  type ComplexityStatus,
} from '@/utils/complexity'

interface ComplexityQuizModalProps {
  readonly isOpen: boolean
  readonly problemTitle: string
  readonly optimalTimeComplexity?: string
  readonly optimalSpaceComplexity?: string
  readonly grade: ComplexityGradeResult | null
  readonly isSubmitting: boolean
  readonly nextId: string | null
  readonly hasFollowUp?: boolean
  readonly onSubmit: (selectedTime: string, selectedSpace: string) => Promise<void>
  readonly onClose: () => void
  readonly onStartFollowUp?: () => void
  readonly onNextProblem?: () => void
}

const STATUS_BADGE: Record<
  ComplexityStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  correct: {
    label: 'Optimal Match',
    className: 'text-accent-green bg-accent-green/10 border-accent-green/35',
    icon: <CheckCircle2 size={13} className="text-accent-green shrink-0" />,
  },
  suboptimal: {
    label: 'Suboptimal Bound',
    className: 'text-accent-amber bg-accent-amber/10 border-accent-amber/35',
    icon: <AlertTriangle size={13} className="text-accent-amber shrink-0" />,
  },
  incorrect: {
    label: 'Incorrect',
    className: 'text-accent-red bg-accent-red/10 border-accent-red/35',
    icon: <XCircle size={13} className="text-accent-red shrink-0" />,
  },
}

export const ComplexityQuizModal = ({
  isOpen,
  problemTitle,
  optimalTimeComplexity,
  optimalSpaceComplexity,
  grade,
  isSubmitting,
  nextId,
  hasFollowUp,
  onSubmit,
  onClose,
  onStartFollowUp,
  onNextProblem,
}: ComplexityQuizModalProps): React.JSX.Element | null => {
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [selectedSpace, setSelectedSpace] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState({ isOpen, grade, problemTitle })

  const options = useMemo(
    () => buildComplexityOptions(optimalTimeComplexity, optimalSpaceComplexity),
    [optimalTimeComplexity, optimalSpaceComplexity],
  )

  if (
    resetKey.isOpen !== isOpen ||
    resetKey.grade !== grade ||
    resetKey.problemTitle !== problemTitle
  ) {
    setResetKey({ isOpen, grade, problemTitle })
    if (isOpen && !grade) {
      setSelectedTime(null)
      setSelectedSpace(null)
    }
  }

  if (!isOpen) return null

  const canSubmit = Boolean(selectedTime && selectedSpace && !isSubmitting)
  const isGraded = grade !== null

  const handleConfirm = async () => {
    if (!selectedTime || !selectedSpace || isSubmitting) return
    await onSubmit(selectedTime, selectedSpace)
  }

  return (
    <OverlayDialog
      label="Post-Solve Complexity Check"
      className="bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 z-50"
      dismissOnBackdrop={isGraded}
      onDismiss={isGraded ? onClose : undefined}
    >
      <div className="w-full max-w-xl rounded-2xl border border-line-strong bg-[#0d0e14] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-15px_rgba(79,141,255,0.2)] overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-line bg-surface-muted/80 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] font-geist bg-accent-green/10 text-accent-green border border-accent-green/30">
                <CheckCircle2 size={11} />
                Accepted
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] font-geist bg-accent-blue/10 text-accent-blue border border-accent-blue/30">
                <Gauge size={11} />
                FAANG Big-O Check
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-foreground tracking-tight">
              {isGraded ? 'Complexity Analysis Result' : 'What is the Time & Space Complexity?'}
            </h2>
            <p className="text-xs text-foreground-muted leading-relaxed">
              {isGraded
                ? problemTitle
                : `Lock in the optimal Big-O bounds for "${problemTitle}" before continuing.`}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex flex-col gap-5 sm:gap-6">
          {!isGraded ? (
            <>
              {/* Time Complexity Selector */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] font-geist text-foreground">
                    <Cpu size={13} className="text-accent-blue" />
                    <span>Time Complexity</span>
                  </label>
                  {selectedTime && (
                    <span className="text-[11px] font-mono font-semibold text-accent-blue">
                      Selected: {formatComplexityDisplay(selectedTime)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {options.map((opt) => {
                    const isSelected = selectedTime === opt
                    return (
                      <button
                        key={`time-${opt}`}
                        type="button"
                        onClick={() => setSelectedTime(opt)}
                        aria-pressed={isSelected}
                        className={`min-h-11 px-3 py-2.5 rounded-xl font-mono text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-accent-blue/15 border-accent-blue text-accent-blue shadow-[0_0_14px_-3px_rgba(79,141,255,0.45)]'
                            : 'bg-surface-elevated/60 border-line text-foreground-muted hover:text-foreground hover:border-line-strong hover:bg-surface-elevated'
                        }`}
                      >
                        {formatComplexityDisplay(opt)}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Space Complexity Selector */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] font-geist text-foreground">
                    <HardDrive size={13} className="text-accent-purple" />
                    <span>Space Complexity</span>
                  </label>
                  {selectedSpace && (
                    <span className="text-[11px] font-mono font-semibold text-accent-purple">
                      Selected: {formatComplexityDisplay(selectedSpace)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {options.map((opt) => {
                    const isSelected = selectedSpace === opt
                    return (
                      <button
                        key={`space-${opt}`}
                        type="button"
                        onClick={() => setSelectedSpace(opt)}
                        aria-pressed={isSelected}
                        className={`min-h-11 px-3 py-2.5 rounded-xl font-mono text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-accent-purple/15 border-accent-purple text-accent-purple shadow-[0_0_14px_-3px_rgba(155,123,255,0.45)]'
                            : 'bg-surface-elevated/60 border-line text-foreground-muted hover:text-foreground hover:border-line-strong hover:bg-surface-elevated'
                        }`}
                      >
                        {formatComplexityDisplay(opt)}
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Overall Verdict Banner */}
              <div
                className={`rounded-xl border p-4 flex items-center gap-3 ${
                  grade.bothCorrect
                    ? 'bg-accent-green/10 border-accent-green/35 text-accent-green'
                    : grade.timeCorrect || grade.spaceCorrect
                      ? 'bg-accent-amber/10 border-accent-amber/35 text-accent-amber'
                      : 'bg-accent-red/10 border-accent-red/35 text-accent-red'
                }`}
              >
                {grade.bothCorrect ? (
                  <CheckCircle2 size={20} className="shrink-0" />
                ) : grade.timeCorrect || grade.spaceCorrect ? (
                  <AlertTriangle size={20} className="shrink-0" />
                ) : (
                  <XCircle size={20} className="shrink-0" />
                )}
                <div className="flex flex-col gap-0.5">
                  <span className="font-geist text-xs font-bold uppercase tracking-wider">
                    {grade.bothCorrect
                      ? 'Spot On — Interview Ready!'
                      : grade.timeCorrect || grade.spaceCorrect
                        ? 'Partial Match — Review Optimal Bounds'
                        : 'Needs Review — Compare Optimal Bounds'}
                  </span>
                  <span className="text-[11px] text-foreground-muted">
                    {grade.bothCorrect
                      ? 'You nailed both the optimal time and space complexity.'
                      : 'Understanding the tightest Big-O bounds is key in FAANG follow-ups.'}
                  </span>
                </div>
              </div>

              {/* Side-by-side Time & Space Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Time Card */}
                <div className="rounded-xl border border-line bg-surface-elevated/60 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider font-geist text-foreground-muted">
                      <Cpu size={12} className="text-accent-blue" />
                      Time
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border font-geist ${STATUS_BADGE[grade.timeStatus].className}`}
                    >
                      {STATUS_BADGE[grade.timeStatus].icon}
                      {STATUS_BADGE[grade.timeStatus].label}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs font-mono pt-1">
                    <span className="text-foreground-muted">Your pick</span>
                    <span
                      className={`font-bold ${
                        grade.timeCorrect ? 'text-accent-green' : 'text-foreground'
                      }`}
                    >
                      {formatComplexityDisplay(grade.selectedTime)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs font-mono border-t border-line/60 pt-2">
                    <span className="text-foreground-muted">Optimal</span>
                    <span className="font-bold text-accent-blue">
                      {formatComplexityDisplay(grade.optimalTime)}
                    </span>
                  </div>
                </div>

                {/* Space Card */}
                <div className="rounded-xl border border-line bg-surface-elevated/60 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider font-geist text-foreground-muted">
                      <HardDrive size={12} className="text-accent-purple" />
                      Space
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border font-geist ${STATUS_BADGE[grade.spaceStatus].className}`}
                    >
                      {STATUS_BADGE[grade.spaceStatus].icon}
                      {STATUS_BADGE[grade.spaceStatus].label}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs font-mono pt-1">
                    <span className="text-foreground-muted">Your pick</span>
                    <span
                      className={`font-bold ${
                        grade.spaceCorrect ? 'text-accent-green' : 'text-foreground'
                      }`}
                    >
                      {formatComplexityDisplay(grade.selectedSpace)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs font-mono border-t border-line/60 pt-2">
                    <span className="text-foreground-muted">Optimal</span>
                    <span className="font-bold text-accent-purple">
                      {formatComplexityDisplay(grade.optimalSpace)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Explanation */}
              <div
                className={`rounded-xl border p-4 flex flex-col gap-1.5 ${
                  grade.bothCorrect
                    ? 'bg-surface-muted/60 border-line'
                    : 'bg-accent-amber/[0.06] border-accent-amber/30'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest font-geist text-accent-amber">
                  <Sparkles size={12} />
                  <span>Complexity Breakdown</span>
                </div>
                <p className="text-xs text-foreground leading-relaxed">
                  {grade.explanation}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-4 border-t border-line bg-surface-muted/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {!isGraded ? (
            <>
              <span className="text-[11px] text-foreground-muted font-geist">
                Select both Time &amp; Space Big-O to grade
              </span>
              <Button
                variant="primary"
                size="md"
                onClick={() => void handleConfirm()}
                disabled={!canSubmit}
                isLoading={isSubmitting}
                className="w-full sm:w-auto min-h-11 sm:min-h-0 font-geist text-xs font-bold uppercase tracking-wider px-5 justify-center"
              >
                Grade Complexity
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="md"
                onClick={onClose}
                className="w-full sm:w-auto min-h-11 sm:min-h-0 font-geist text-xs font-bold uppercase tracking-wider px-4 justify-center"
              >
                Continue
              </Button>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {hasFollowUp && onStartFollowUp && (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => {
                      onClose()
                      onStartFollowUp()
                    }}
                    className="w-full sm:w-auto min-h-11 sm:min-h-0 font-geist text-xs font-bold uppercase tracking-wider px-4 flex items-center justify-center gap-1.5 bg-accent-amber hover:bg-accent-amber/90 text-black border-accent-amber"
                  >
                    <Sparkles size={13} />
                    <span>Part 2 Follow-Up</span>
                    <ArrowRight size={13} />
                  </Button>
                )}
                {nextId && onNextProblem && (
                  <Button
                    variant={hasFollowUp ? 'secondary' : 'primary'}
                    size="md"
                    onClick={() => {
                      onClose()
                      onNextProblem()
                    }}
                    className="w-full sm:w-auto min-h-11 sm:min-h-0 font-geist text-xs font-bold uppercase tracking-wider px-4 flex items-center justify-center gap-1.5"
                  >
                    <span>Next Problem</span>
                    <ArrowRight size={13} />
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </OverlayDialog>
  )
}
