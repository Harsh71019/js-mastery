import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  X,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Code2,
  HelpCircle,
  Sparkles,
  ExternalLink,
  ChevronRight,
  AlertCircle,
} from 'lucide-react'
import type { RadioPlaybook, RadioStageKey } from '@/types/systemDesign'
import { RADIO_STAGE_META } from '@/data/radioPlaybooks'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import { CompanyBadge } from '@/components/ui/Badge'

interface RadioPlaybookModalProps {
  readonly playbook: RadioPlaybook
  readonly checkedIds: readonly string[]
  readonly onToggleCheck: (itemId: string) => void
  readonly onClose: () => void
}

type ModalSection = RadioStageKey | 'DRILL'

const LAYER_STYLES: Record<'UI' | 'State' | 'Network' | 'Storage', string> = {
  UI: 'border-sky-400/30 bg-sky-400/10 text-sky-400',
  State: 'border-accent-purple/30 bg-accent-purple/10 text-accent-purple',
  Network: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
  Storage: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
}

const OPT_CATEGORY_STYLES: Record<
  'Performance' | 'Accessibility' | 'Network' | 'UX & Resilience',
  string
> = {
  Performance: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
  Accessibility: 'border-accent-purple/30 bg-accent-purple/10 text-accent-purple',
  Network: 'border-accent/30 bg-accent/10 text-accent',
  'UX & Resilience': 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
}

export const RadioPlaybookModal: React.FC<RadioPlaybookModalProps> = ({
  playbook,
  checkedIds,
  onToggleCheck,
  onClose,
}) => {
  const navigate = useNavigate()
  const [activeSection, setActiveSection] = useState<ModalSection>('R')
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({})

  const completedChecklist = playbook.checklist.filter((item) => checkedIds.includes(item.id)).length
  const totalChecklist = playbook.checklist.length

  const currentStageChecklist =
    activeSection === 'DRILL'
      ? []
      : playbook.checklist.filter((item) => item.stage === activeSection)

  const handleOpenUiSandbox = (): void => {
    if (!playbook.relatedUiProblemId) return
    onClose()
    navigate(`/problem/${playbook.relatedUiProblemId}`)
  }

  return (
    <OverlayDialog
      label={`${playbook.title} RADIO Playbook`}
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex items-center justify-center p-2 sm:p-5 bg-black/75 backdrop-blur-md"
    >
      <div
        className="glass-card w-full max-w-5xl max-h-[92dvh] rounded-3xl border border-line-strong shadow-2xl flex flex-col overflow-hidden bg-[#0b0c10]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-line flex items-start justify-between gap-4 bg-bg-secondary/80">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-accent-purple/35 bg-accent-purple/10 text-accent-purple text-[10px] font-bold uppercase tracking-wider font-geist">
                <Layers size={11} />
                <span>RADIO Playbook</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-geist text-foreground-muted">
                <Clock size={12} />
                <span>{playbook.estimatedMinutes}m interview</span>
              </span>
              {playbook.companies.map((slug) => (
                <CompanyBadge key={slug} slug={slug} />
              ))}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              {playbook.title}
            </h2>
            <p className="text-xs text-foreground-muted">{playbook.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {playbook.relatedUiProblemId && (
              <button
                type="button"
                onClick={handleOpenUiSandbox}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-sky-400/35 bg-sky-400/10 text-sky-400 hover:bg-sky-400/20 text-xs font-geist font-semibold transition-colors cursor-pointer"
              >
                <Code2 size={13} />
                <span>Practice in UI Sandbox</span>
                <ExternalLink size={11} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close playbook"
              className="p-2 rounded-full border border-line bg-surface-muted/70 text-foreground-muted hover:text-foreground hover:border-line-strong cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Interactive RADIO Stepper */}
        <div className="px-4 sm:px-7 py-3 border-b border-line bg-bg-primary/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {RADIO_STAGE_META.map((stage) => {
            const isActive = activeSection === stage.key
            const stageItems = playbook.checklist.filter((c) => c.stage === stage.key)
            const stageDone =
              stageItems.length > 0 && stageItems.every((c) => checkedIds.includes(c.id))
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActiveSection(stage.key)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-left transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'border-accent/45 bg-accent/15 text-foreground shadow-glow-sm'
                    : 'border-line bg-surface-muted/50 text-foreground-muted hover:text-foreground hover:border-line-strong'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center font-geist text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: isActive ? stage.color : 'rgba(255,255,255,0.06)',
                    color: isActive ? '#040814' : stageDone ? '#2dd4a0' : '#a1a8ba',
                  }}
                >
                  {stage.key}
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold font-geist leading-none">{stage.label}</span>
                  <span className="text-[10px] text-foreground-muted/80 mt-0.5 hidden md:inline">
                    {stage.subtitle}
                  </span>
                </div>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setActiveSection('DRILL')}
            className={`ml-auto flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-geist font-bold transition-all cursor-pointer shrink-0 ${
              activeSection === 'DRILL'
                ? 'border-accent-amber/45 bg-accent-amber/15 text-accent-amber'
                : 'border-line bg-surface-muted/50 text-foreground-muted hover:text-foreground'
            }`}
          >
            <HelpCircle size={14} />
            <span>Tradeoff Drill ({playbook.tradeoffQuiz.length})</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-7 flex flex-col gap-6">
          {/* R: Requirements */}
          {activeSection === 'R' && (
            <>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {playbook.radio.requirements.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent font-geist">
                    Functional Requirements
                  </span>
                  <ul className="flex flex-col gap-2">
                    {playbook.radio.requirements.functional.map((item, i) => (
                      <li key={i} className="text-xs text-foreground/90 flex items-start gap-2 leading-relaxed">
                        <ChevronRight size={13} className="text-accent shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent-green font-geist">
                    Non-Functional Requirements
                  </span>
                  <ul className="flex flex-col gap-2">
                    {playbook.radio.requirements.nonFunctional.map((item, i) => (
                      <li key={i} className="text-xs text-foreground/90 flex items-start gap-2 leading-relaxed">
                        <ChevronRight size={13} className="text-accent-green shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-accent-amber/25 bg-accent-amber/[0.05] p-4 flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent-amber font-geist">
                    Clarifying Questions to Ask the Interviewer
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {playbook.radio.requirements.clarifyingQuestions.map((q, i) => (
                      <li key={i} className="text-xs text-foreground/90 leading-relaxed">
                        • {q}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-line bg-surface-muted/60 p-4 flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                    Explicitly Out of Scope
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {playbook.radio.requirements.outOfScope.map((item, i) => (
                      <li key={i} className="text-xs text-foreground-muted leading-relaxed">
                        • {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}

          {/* A: Architecture */}
          {activeSection === 'A' && (
            <>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {playbook.radio.architecture.summary}
              </p>

              <div className="rounded-2xl border border-line bg-[#050507] p-4 overflow-x-auto">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-purple font-geist mb-2">
                  Component &amp; Data-Flow Topology
                </div>
                <pre className="font-geist text-[11px] sm:text-xs text-foreground/90 leading-relaxed whitespace-pre">
                  {playbook.radio.architecture.diagramAscii}
                </pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {playbook.radio.architecture.components.map((comp) => (
                  <div
                    key={comp.name}
                    className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-geist text-xs font-bold text-foreground">{comp.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[9px] font-geist font-bold uppercase ${LAYER_STYLES[comp.layer]}`}
                      >
                        {comp.layer}
                      </span>
                    </div>
                    <p className="text-xs text-foreground-muted leading-relaxed">{comp.responsibility}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                  Key Architectural Tradeoffs
                </span>
                <div className="flex flex-col gap-2.5">
                  {playbook.radio.architecture.keyDecisions.map((kd) => (
                    <div
                      key={kd.decision}
                      className="rounded-2xl border border-line bg-surface-muted/60 p-4 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-foreground">{kd.decision}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-accent text-[10px] font-geist font-bold">
                          Choice: {kd.choice}
                        </span>
                      </div>
                      <p className="text-xs text-foreground/85 leading-relaxed">
                        <strong className="text-accent-green">Why:</strong> {kd.rationale}
                      </p>
                      <p className="text-xs text-foreground-muted leading-relaxed">
                        <strong className="text-accent-amber">Tradeoff:</strong> {kd.tradeoff}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* D: Data Model */}
          {activeSection === 'D' && (
            <>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {playbook.radio.dataModel.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {playbook.radio.dataModel.entities.map((entity) => (
                  <div
                    key={entity.name}
                    className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-geist text-xs font-bold text-foreground">{entity.name}</span>
                      <span className="px-2 py-0.5 rounded-full border border-accent-green/30 bg-accent-green/10 text-accent-green text-[9px] font-geist font-bold uppercase">
                        {entity.source}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {entity.fields.map((field) => (
                        <code
                          key={field}
                          className="px-2 py-0.5 rounded-md bg-black/50 border border-line text-[11px] font-geist text-foreground/85"
                        >
                          {field}
                        </code>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-line bg-[#050507] p-4 overflow-x-auto">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-green font-geist mb-2">
                  Normalized Client Store Shape
                </div>
                <pre className="font-geist text-xs text-foreground/90 leading-relaxed">
                  <code>{playbook.radio.dataModel.normalizedExample}</code>
                </pre>
              </div>

              <div className="rounded-2xl border border-accent-green/25 bg-accent-green/[0.06] p-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-green font-geist mb-1">
                  Caching &amp; Persistence Strategy
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  {playbook.radio.dataModel.cachingStrategy}
                </p>
              </div>
            </>
          )}

          {/* I: Interface */}
          {activeSection === 'I' && (
            <>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {playbook.radio.interface.summary}
              </p>

              <div className="flex flex-col gap-3">
                {playbook.radio.interface.endpoints.map((ep) => (
                  <div
                    key={ep.name}
                    className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full border border-accent-amber/35 bg-accent-amber/10 text-accent-amber text-[10px] font-geist font-bold">
                        {ep.protocol}
                      </span>
                      <code className="text-xs font-geist font-bold text-foreground">{ep.name}</code>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-geist">
                      <div className="p-2.5 rounded-xl bg-black/40 border border-line">
                        <span className="text-foreground-muted block text-[9px] uppercase mb-0.5">Request</span>
                        <span className="text-foreground/90">{ep.request}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/40 border border-line">
                        <span className="text-foreground-muted block text-[9px] uppercase mb-0.5">Response</span>
                        <span className="text-accent-green/95">{ep.response}</span>
                      </div>
                    </div>
                    <p className="text-xs text-foreground-muted leading-relaxed">{ep.notes}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-line bg-[#050507] p-4 overflow-x-auto">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-amber font-geist mb-2">
                  Component Interface Contract
                </div>
                <pre className="font-geist text-xs text-foreground/90 leading-relaxed">
                  <code>{playbook.radio.interface.componentProps}</code>
                </pre>
              </div>
            </>
          )}

          {/* O: Optimizations */}
          {activeSection === 'O' && (
            <>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {playbook.radio.optimizations.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {playbook.radio.optimizations.items.map((opt) => (
                  <div
                    key={opt.title}
                    className="rounded-2xl border border-line bg-surface-elevated/40 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[9px] font-geist font-bold uppercase ${OPT_CATEGORY_STYLES[opt.category]}`}
                      >
                        {opt.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-foreground">{opt.title}</h4>
                    <p className="text-xs text-foreground/85 leading-relaxed">{opt.technique}</p>
                    <p className="text-xs text-accent-green leading-relaxed mt-auto pt-1">
                      <strong>Impact:</strong> {opt.impact}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Stage Interview Checklist */}
          {currentStageChecklist.length > 0 && (
            <div className="rounded-2xl border border-line-strong bg-surface-muted/60 p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-accent font-geist">
                  <Sparkles size={12} />
                  <span>Interview Self-Check ({completedChecklist}/{totalChecklist})</span>
                </span>
              </div>
              {currentStageChecklist.map((item) => {
                const checked = checkedIds.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleCheck(item.id)}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      checked
                        ? 'border-accent-green/35 bg-accent-green/[0.08] text-foreground'
                        : 'border-line bg-bg-primary/50 text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 size={15} className="text-accent-green shrink-0 mt-0.5" />
                    ) : (
                      <Circle size={15} className="text-foreground-muted shrink-0 mt-0.5" />
                    )}
                    <span className="text-xs leading-relaxed">{item.prompt}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Tradeoff Drill Quiz */}
          {activeSection === 'DRILL' && (
            <div className="flex flex-col gap-4">
              <p className="text-xs text-foreground-muted">
                Test your FAANG Frontend System Design intuition on real follow-up questions interviewers ask for{' '}
                <strong className="text-foreground">{playbook.title}</strong>.
              </p>
              {playbook.tradeoffQuiz.map((q, qIdx) => {
                const chosen = selectedAnswers[q.id]
                const isAnswered = chosen !== undefined
                const isCorrect = chosen === q.correctIndex
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-line bg-surface-elevated/40 p-4 sm:p-5 flex flex-col gap-3"
                  >
                    <div className="flex items-start gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent text-[10px] font-geist font-bold shrink-0">
                        Q{qIdx + 1} · {q.stage}
                      </span>
                      <p className="text-sm font-semibold text-foreground leading-snug">{q.question}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      {q.options.map((opt, idx) => {
                        const picked = chosen === idx
                        const correctOption = idx === q.correctIndex
                        let style =
                          'border-line bg-surface-muted/60 text-foreground/90 hover:border-line-strong'
                        if (isAnswered) {
                          if (correctOption) {
                            style = 'border-accent-green/50 bg-accent-green/12 text-accent-green'
                          } else if (picked && !correctOption) {
                            style = 'border-accent-red/50 bg-accent-red/12 text-accent-red'
                          } else {
                            style = 'border-line bg-surface-muted/30 text-foreground-muted opacity-70'
                          }
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [q.id]: idx }))
                            }
                            className={`text-left px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed transition-all cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        )
                      })}
                    </div>
                    {isAnswered && (
                      <div
                        className={`rounded-xl border p-3 text-xs leading-relaxed flex items-start gap-2 ${
                          isCorrect
                            ? 'border-accent-green/30 bg-accent-green/[0.06] text-foreground/90'
                            : 'border-accent-amber/30 bg-accent-amber/[0.06] text-foreground/90'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 size={14} className="text-accent-green shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle size={14} className="text-accent-amber shrink-0 mt-0.5" />
                        )}
                        <span>{q.explanation}</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </OverlayDialog>
  )
}
