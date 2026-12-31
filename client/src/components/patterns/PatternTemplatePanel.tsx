import React, { useState } from 'react'
import { Code2, Copy, Check, ChevronDown, ChevronUp, Cpu, HardDrive, ShieldCheck, Sparkles } from 'lucide-react'
import { PATTERN_TEMPLATES, matchPatternTemplate, type PatternTemplate } from '@/data/patternTemplates'
import { formatComplexityDisplay } from '@/utils/complexity'

interface PatternTemplatePanelProps {
  readonly patternTag: string
}

export const PatternTemplatePanel = ({ patternTag }: PatternTemplatePanelProps): React.JSX.Element => {
  const matched = matchPatternTemplate(patternTag)
  const [prevPatternTag, setPrevPatternTag] = useState(patternTag)
  const [selectedId, setSelectedId] = useState<PatternTemplate['id']>(matched?.id ?? PATTERN_TEMPLATES[0]!.id)
  const [isExpanded, setIsExpanded] = useState<boolean>(Boolean(matched))
  const [copied, setCopied] = useState(false)

  if (patternTag !== prevPatternTag) {
    setPrevPatternTag(patternTag)
    setSelectedId(matched?.id ?? PATTERN_TEMPLATES[0]!.id)
    setIsExpanded(Boolean(matched))
    setCopied(false)
  }

  const activeTemplate =
    PATTERN_TEMPLATES.find((t) => t.id === selectedId) ?? PATTERN_TEMPLATES[0]!

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(activeTemplate.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <section
      aria-label="Reusable Pattern Templates"
      className="glass-card rounded-2xl border border-line overflow-hidden relative z-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-surface-muted/40 border-b border-line/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-accent-blue/10 border border-accent-blue/25 flex items-center justify-center text-accent-blue shrink-0">
            <Code2 size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-foreground tracking-tight">
                Reusable Pattern Templates
              </h2>
              {matched && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-green/10 border border-accent-green/25 text-accent-green font-geist">
                  <Sparkles size={10} /> Matched: {matched.name}
                </span>
              )}
            </div>
            <p className="text-xs text-foreground-muted truncate">
              Interview-ready starter skeletons for core FAANG algorithmic patterns
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 min-h-11 sm:min-h-0 px-3.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider font-geist border border-line bg-surface-elevated/70 text-foreground-muted hover:text-foreground hover:border-line-strong transition-colors cursor-pointer"
        >
          <span>{isExpanded ? 'Hide Template' : 'Show Templates'}</span>
          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {isExpanded && (
        <div className="p-5 flex flex-col gap-4">
          {/* Template Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Pattern template tabs">
            {PATTERN_TEMPLATES.map((tpl) => {
              const isActive = tpl.id === activeTemplate.id
              const isMatched = matched?.id === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedId(tpl.id)
                    setCopied(false)
                  }}
                  className={`min-h-11 sm:min-h-0 px-3 py-1.5 rounded-full text-xs font-semibold font-geist transition-all cursor-pointer border flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-accent-blue/15 text-accent-blue border-accent-blue/40 shadow-glow-sm'
                      : 'bg-surface-muted/40 text-foreground-muted border-line hover:text-foreground hover:bg-surface-elevated/60'
                  }`}
                >
                  <span>{tpl.name}</span>
                  {isMatched && (
                    <span className="w-1.5 h-1.5 rounded-full bg-accent-green" title="Matches current pattern" />
                  )}
                </button>
              )
            })}
          </div>

          {/* Active Template Details + Code */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="rounded-xl border border-line bg-surface-elevated/50 p-4 flex flex-col gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">{activeTemplate.name}</h3>
                  <p className="text-xs text-foreground-muted mt-0.5">{activeTemplate.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-blue/10 border border-accent-blue/25 text-accent-blue font-mono text-[11px] font-semibold">
                    <Cpu size={11} />
                    <span>Time: {formatComplexityDisplay(activeTemplate.timeComplexity)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-purple/10 border border-accent-purple/25 text-accent-purple font-mono text-[11px] font-semibold">
                    <HardDrive size={11} />
                    <span>Space: {formatComplexityDisplay(activeTemplate.spaceComplexity)}</span>
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-foreground-muted font-geist">
                    When to Recognize
                  </span>
                  <ul className="flex flex-col gap-1.5 text-xs text-text-secondary leading-relaxed">
                    {activeTemplate.whenToUse.map((item, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-accent-blue font-bold">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-accent-amber/25 bg-accent-amber/[0.04] p-3.5 flex gap-2.5">
                <ShieldCheck size={15} className="text-accent-amber shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent-amber font-geist">
                    Key Invariant
                  </span>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    {activeTemplate.keyInvariant}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col rounded-xl border border-line bg-[#0a0a0a] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/5 bg-white/[0.02]">
                <span className="min-w-0 truncate text-[10px] font-bold uppercase tracking-[0.2em] text-foreground-muted font-geist">
                  JavaScript Template — {activeTemplate.name}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 min-h-11 sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider font-geist border border-white/10 bg-white/[0.03] text-foreground-muted hover:text-foreground hover:border-white/20 transition-colors cursor-pointer shrink-0"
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
              <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-text-primary">
                <code>{activeTemplate.code}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
