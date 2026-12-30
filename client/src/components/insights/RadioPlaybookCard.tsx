import React from 'react'
import { Clock, ArrowRight, CheckCircle2, Layers } from 'lucide-react'
import type { RadioPlaybook } from '@/types/systemDesign'
import { RADIO_STAGE_META } from '@/data/radioPlaybooks'
import { CompanyBadge } from '@/components/ui/Badge'

interface RadioPlaybookCardProps {
  readonly playbook: RadioPlaybook
  readonly checkedIds: readonly string[]
  readonly onOpen: (playbook: RadioPlaybook) => void
}

export const RadioPlaybookCard: React.FC<RadioPlaybookCardProps> = ({
  playbook,
  checkedIds,
  onOpen,
}) => {
  const totalChecklist = playbook.checklist.length
  const completedCount = playbook.checklist.filter((item) => checkedIds.includes(item.id)).length
  const progressPct = totalChecklist > 0 ? Math.round((completedCount / totalChecklist) * 100) : 0

  return (
    <button
      type="button"
      onClick={() => onOpen(playbook)}
      className="group glass-card text-left rounded-3xl p-5 sm:p-6 flex flex-col gap-4 hover:border-line-strong transition-all duration-200 cursor-pointer relative overflow-hidden active-press"
    >
      <div
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-15 group-hover:opacity-25 transition-opacity"
        style={{ backgroundColor: playbook.accentColor }}
      />

      {/* Top Row: Badge + Time */}
      <div className="flex items-center justify-between gap-2 relative z-10">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist ${
            playbook.difficulty === 'Advanced'
              ? 'border-accent-red/30 bg-accent-red/10 text-accent-red'
              : 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber'
          }`}
        >
          <Layers size={11} />
          <span>{playbook.difficulty}</span>
        </span>

        <span className="inline-flex items-center gap-1 text-[11px] font-geist text-foreground-muted">
          <Clock size={12} />
          <span>{playbook.estimatedMinutes}m</span>
        </span>
      </div>

      {/* Title & Summary */}
      <div className="flex flex-col gap-1.5 relative z-10">
        <h3 className="font-display text-lg font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
          {playbook.title}
        </h3>
        <p className="text-xs font-medium text-foreground-muted/90">{playbook.subtitle}</p>
        <p className="text-xs text-text-tertiary leading-relaxed line-clamp-2 mt-1">
          {playbook.summary}
        </p>
      </div>

      {/* RADIO Stage Pills */}
      <div className="flex items-center gap-1.5 relative z-10">
        {RADIO_STAGE_META.map((stage) => {
          const stageItems = playbook.checklist.filter((c) => c.stage === stage.key)
          const stageDone =
            stageItems.length > 0 && stageItems.every((c) => checkedIds.includes(c.id))
          return (
            <span
              key={stage.key}
              title={stage.label}
              className={`w-7 h-7 rounded-xl border flex items-center justify-center font-geist text-[11px] font-bold transition-colors ${
                stageDone
                  ? 'border-accent-green/45 bg-accent-green/15 text-accent-green'
                  : 'border-line bg-surface-muted/70 text-foreground-muted'
              }`}
            >
              {stage.key}
            </span>
          )
        })}
        <span className="ml-auto text-[10px] font-geist font-bold text-foreground-muted tnum">
          {completedCount}/{totalChecklist}
        </span>
      </div>

      {/* Companies & Tags */}
      <div className="flex items-center gap-1.5 flex-wrap relative z-10">
        {playbook.companies.slice(0, 3).map((slug) => (
          <CompanyBadge key={slug} slug={slug} />
        ))}
        {playbook.tags.slice(0, 2).map((tag) => (
          <span
            key={tag}
            className="px-2 py-0.5 rounded-full border border-line bg-surface-muted/60 text-[10px] font-geist text-foreground-muted"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Footer Progress + CTA */}
      <div className="mt-auto pt-3 border-t border-line flex items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {progressPct === 100 ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-geist font-bold text-accent-green">
              <CheckCircle2 size={13} />
              <span>Interview Ready</span>
            </span>
          ) : (
            <div className="flex items-center gap-2 flex-1">
              <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%`, backgroundColor: playbook.accentColor }}
                />
              </div>
              <span className="text-[10px] font-geist text-foreground-muted tnum">{progressPct}%</span>
            </div>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-geist font-semibold text-accent group-hover:translate-x-0.5 transition-transform shrink-0">
          <span>Open</span>
          <ArrowRight size={13} />
        </span>
      </div>
    </button>
  )
}
