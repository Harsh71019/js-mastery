import React from 'react'
import { CheckCircle2, ShieldAlert, Lock, ArrowRightLeft, BookOpen, Compass, ShieldCheck, Briefcase } from 'lucide-react'
import {
  CORE_PRACTICE_MODES,
  PRACTICE_MODE_CONTRACTS,
  type CorePracticeMode,
} from '@/utils/practiceModes'
import { Button } from '@/components/ui/Button'

const MODE_ICON: Record<CorePracticeMode, React.ReactNode> = {
  learn: <BookOpen size={12} />,
  practice: <Compass size={12} />,
  independent: <ShieldCheck size={12} />,
  real_world: <Briefcase size={12} />,
}

const MODE_ACCENT: Record<CorePracticeMode, string> = {
  learn: 'bg-accent-blue/15 border-accent-blue/40 text-accent-blue',
  practice: 'bg-accent-green/15 border-accent-green/40 text-accent-green',
  independent: 'bg-accent-amber/15 border-accent-amber/40 text-accent-amber',
  real_world: 'bg-purple-500/15 border-purple-500/40 text-purple-300',
}

interface ModeSelectorBarProps {
  readonly activeMode: CorePracticeMode
  readonly onSelectMode: (mode: CorePracticeMode) => void
  readonly onSwitchToAssisted?: () => void
  readonly preservedAttemptSessionId?: string | null
  readonly blockedMessage?: string | null
}

export const ModeSelectorBar: React.FC<ModeSelectorBarProps> = ({
  activeMode,
  onSelectMode,
  onSwitchToAssisted,
  preservedAttemptSessionId,
  blockedMessage,
}) => {
  const showSwitchButton =
    (activeMode === 'independent' || activeMode === 'real_world') && Boolean(onSwitchToAssisted)

  return (
    <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-b border-line bg-surface-muted/90 shrink-0">
      <span className="text-[10px] font-bold uppercase tracking-wider text-text-tertiary font-geist">
        Mode
      </span>
      <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Practice mode">
        {CORE_PRACTICE_MODES.map((mode) => {
          const contract = PRACTICE_MODE_CONTRACTS[mode]
          const isActive = mode === activeMode
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectMode(mode)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-geist border transition-colors cursor-pointer ${
                isActive
                  ? MODE_ACCENT[mode]
                  : 'bg-transparent border-line text-foreground-muted hover:text-foreground hover:bg-surface-elevated/60'
              }`}
              title={contract.shortDescription}
            >
              {MODE_ICON[mode]}
              <span>{contract.label}</span>
            </button>
          )
        })}
      </div>

      {preservedAttemptSessionId && (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-geist bg-accent-blue/10 border border-accent-blue/30 text-accent-blue"
          title={`Original attempt preserved (${preservedAttemptSessionId.slice(0, 8)})`}
        >
          <Lock size={10} />
          <span>Original attempt preserved</span>
        </span>
      )}

      {showSwitchButton && (
        <button
          type="button"
          onClick={onSwitchToAssisted}
          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-geist border border-line-strong bg-surface-elevated text-foreground hover:border-accent-amber/50 hover:text-accent-amber transition-colors cursor-pointer"
        >
          <ArrowRightLeft size={11} />
          <span>Switch to Assisted Practice</span>
        </button>
      )}

      {blockedMessage && (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-geist bg-accent-red/10 border border-accent-red/30 text-accent-red"
        >
          <ShieldAlert size={11} />
          <span>{blockedMessage}</span>
        </span>
      )}
    </div>
  )
}

interface ModeContractBannerProps {
  readonly mode: CorePracticeMode
  readonly autocompleteEnabled: boolean
  readonly onToggleAutocomplete: (enabled: boolean) => void
  readonly onStartAttempt: () => void
  readonly onSelectMode: (mode: CorePracticeMode) => void
}

export const ModeContractCard: React.FC<ModeContractBannerProps> = ({
  mode,
  autocompleteEnabled,
  onToggleAutocomplete,
  onStartAttempt,
  onSelectMode,
}) => {
  const contract = PRACTICE_MODE_CONTRACTS[mode]

  return (
    <div
      className="mx-3 my-2 rounded-2xl border border-line-strong bg-surface-elevated/95 p-4 flex flex-col gap-3 shrink-0 shadow-lg"
      role="region"
      aria-label={`${contract.label} mode contract`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-geist border ${MODE_ACCENT[mode]}`}
          >
            {MODE_ICON[mode]}
            <span>{contract.label} Mode Contract</span>
          </span>
          {contract.startsBlankEditable && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-geist bg-accent-amber/10 border border-accent-amber/30 text-accent-amber">
              Starts blank
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {CORE_PRACTICE_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSelectMode(m)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-geist cursor-pointer transition-colors ${
                m === mode
                  ? 'bg-white/10 text-foreground font-semibold'
                  : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              {PRACTICE_MODE_CONTRACTS[m].label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-foreground-muted leading-relaxed">{contract.shortDescription}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-geist">
        <div className="rounded-xl border border-accent-green/25 bg-accent-green/[0.04] p-2.5">
          <div className="font-bold uppercase tracking-wider text-[10px] text-accent-green mb-1.5">
            Allowed
          </div>
          <ul className="flex flex-col gap-1 text-foreground-muted">
            {contract.allowedTools.map((item) => (
              <li key={item} className="flex items-start gap-1.5">
                <CheckCircle2 size={12} className="text-accent-green shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-accent-red/25 bg-accent-red/[0.04] p-2.5">
          <div className="font-bold uppercase tracking-wider text-[10px] text-accent-red mb-1.5">
            Disabled / Restricted
          </div>
          <ul className="flex flex-col gap-1 text-foreground-muted">
            {contract.restrictedTools.map((item) => (
              <li key={item} className="flex items-start gap-1.5">
                <Lock size={11} className="text-accent-red shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line">
        <div className="flex flex-col gap-1">
          {contract.allowOptionalAutocomplete && (
            <label className="inline-flex items-center gap-2 text-[11px] font-geist text-foreground-muted cursor-pointer">
              <input
                type="checkbox"
                checked={autocompleteEnabled}
                onChange={(e) => onToggleAutocomplete(e.target.checked)}
                className="accent-accent-blue rounded"
              />
              <span>Optional autocomplete (recorded on attempt)</span>
            </label>
          )}
          <p className="text-[10px] text-text-tertiary font-geist">{contract.honestyNotice}</p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={onStartAttempt}
          className="text-xs font-bold uppercase tracking-wider font-geist px-4"
        >
          Start {contract.label} Attempt
        </Button>
      </div>
    </div>
  )
}
