import React, { useState } from 'react'
import { X, Plus, Sparkles, Trash2 } from 'lucide-react'
import { OverlayDialog } from '@/components/ui/OverlayDialog'
import {
  BEHAVIORAL_THEMES,
  FAANG_COMPANY_PRESETS,
  THEME_META,
  type BehavioralStory,
  type BehavioralTheme,
  type CreateBehavioralStoryPayload,
} from '@/types/behavioralStory'

interface StoryDrawerProps {
  readonly story: BehavioralStory | null
  readonly saving: boolean
  readonly onClose: () => void
  readonly onSave: (payload: CreateBehavioralStoryPayload, existingId?: string) => Promise<void>
  readonly onDelete?: (storyId: string) => Promise<void>
}

export const StoryDrawer = ({
  story,
  saving,
  onClose,
  onSave,
  onDelete,
}: StoryDrawerProps): React.JSX.Element => {
  const [title, setTitle] = useState(story?.title ?? '')
  const [prompt, setPrompt] = useState(story?.prompt ?? '')
  const [themes, setThemes] = useState<BehavioralTheme[]>(
    story?.themes ?? ['Ownership'],
  )
  const [companies, setCompanies] = useState<string[]>(story?.companies ?? [])
  const [companyInput, setCompanyInput] = useState('')
  const [situation, setSituation] = useState(story?.situation ?? '')
  const [task, setTask] = useState(story?.task ?? '')
  const [action, setAction] = useState(story?.action ?? '')
  const [result, setResult] = useState(story?.result ?? '')
  const [metrics, setMetrics] = useState(story?.metrics ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const toggleTheme = (theme: BehavioralTheme) => {
    setThemes((prev) =>
      prev.includes(theme)
        ? prev.filter((item) => item !== theme)
        : [...prev, theme],
    )
  }

  const addCompany = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    setCompanies((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return prev
      if (prev.length >= 15) return prev
      return [...prev, trimmed]
    })
    setCompanyInput('')
  }

  const removeCompany = (target: string) => {
    setCompanies((prev) => prev.filter((c) => c !== target))
  }

  const handleSuggestPrompt = () => {
    const primary = themes[0] ?? 'Ownership'
    setPrompt(THEME_META[primary].samplePrompt)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)

    if (title.trim().length < 3) {
      setFormError('Title must be at least 3 characters.')
      return
    }
    if (themes.length === 0) {
      setFormError('Select at least one behavioral theme.')
      return
    }
    if (!situation.trim() || !task.trim() || !action.trim() || !result.trim()) {
      setFormError('All four STAR fields (Situation, Task, Action, Result) are required.')
      return
    }

    try {
      await onSave(
        {
          title: title.trim(),
          prompt: prompt.trim(),
          situation: situation.trim(),
          task: task.trim(),
          action: action.trim(),
          result: result.trim(),
          metrics: metrics.trim(),
          themes,
          companies,
        },
        story?.storyId,
      )
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save story')
    }
  }

  const handleDelete = async () => {
    if (!story || !onDelete) return
    try {
      await onDelete(story.storyId)
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to delete story')
    }
  }

  return (
    <OverlayDialog
      label={story ? 'Edit behavioral story' : 'New behavioral story'}
      onDismiss={onClose}
      dismissOnBackdrop
      className="flex justify-end bg-black/75"
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-line bg-surface-muted text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-surface">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {story ? 'Edit STAR Story' : 'New STAR Story'}
            </h2>
            <p className="text-xs text-foreground-muted mt-0.5">
              Map an engineering project to FAANG themes in crisp Situation-Task-Action-Result format.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface-muted text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="behavioral-story-form"
          onSubmit={handleSubmit}
          className="custom-scrollbar flex-1 overflow-y-auto px-5 py-5 space-y-5"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-accent-red/40 bg-accent-red/10 px-3.5 py-2.5 text-xs text-accent-red"
            >
              {formError}
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="story-title"
              className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
            >
              Story Title *
            </label>
            <input
              id="story-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Migrated payment webhook pipeline with zero downtime"
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none"
            />
          </div>

          {/* Themes */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted">
              FAANG Themes * (select 1+)
            </span>
            <div className="flex flex-wrap gap-2">
              {BEHAVIORAL_THEMES.map((theme) => {
                const active = themes.includes(theme)
                return (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => toggleTheme(theme)}
                    aria-pressed={active}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? THEME_META[theme].badgeClass
                        : 'border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground'
                    }`}
                  >
                    {theme}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Interview Prompt */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="story-prompt"
                className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                Interview Prompt (shown during Quick Recall)
              </label>
              <button
                type="button"
                onClick={handleSuggestPrompt}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
              >
                <Sparkles size={12} />
                Suggest for {themes[0] ?? 'Ownership'}
              </button>
            </div>
            <input
              id="story-prompt"
              type="text"
              maxLength={300}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Optional — leave blank to auto-use a theme prompt during recall"
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none"
            />
          </div>

          {/* Companies */}
          <div className="space-y-2">
            <label
              htmlFor="story-company-input"
              className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
            >
              Target Companies / Leadership Principles
            </label>
            <div className="flex gap-2">
              <input
                id="story-company-input"
                type="text"
                maxLength={40}
                value={companyInput}
                onChange={(e) => setCompanyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCompany(companyInput)
                  }
                }}
                placeholder="Add company (e.g., Amazon, Google, Stripe)"
                className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => addCompany(companyInput)}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-line-strong cursor-pointer"
              >
                <Plus size={13} />
                Add
              </button>
            </div>

            {companies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {companies.map((company) => (
                  <span
                    key={company}
                    className="inline-flex items-center gap-1.5 rounded border border-line-strong bg-surface-elevated px-2 py-0.5 text-xs text-foreground"
                  >
                    {company}
                    <button
                      type="button"
                      onClick={() => removeCompany(company)}
                      aria-label={`Remove ${company}`}
                      className="text-foreground-muted hover:text-accent-red cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-text-tertiary">Quick add:</span>
              {FAANG_COMPANY_PRESETS.filter(
                (preset) => !companies.some((c) => c.toLowerCase() === preset.toLowerCase()),
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addCompany(preset)}
                  className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* STAR Sections */}
          <div className="space-y-4 border-t border-line pt-4">
            <div className="space-y-1.5">
              <label
                htmlFor="story-situation"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-accent-blue/15 text-[11px] font-bold text-accent-blue">
                  S
                </span>
                Situation *
              </label>
              <textarea
                id="story-situation"
                required
                rows={3}
                maxLength={3000}
                value={situation}
                onChange={(e) => setSituation(e.target.value)}
                placeholder="Context, team size, system scale, and why this mattered (aim for 15-20 seconds spoken)."
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="story-task"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-accent-purple/15 text-[11px] font-bold text-accent-purple">
                  T
                </span>
                Task *
              </label>
              <textarea
                id="story-task"
                required
                rows={2}
                maxLength={3000}
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder="Your specific ownership, goal, and constraints."
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="story-action"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-accent-amber/15 text-[11px] font-bold text-accent-amber">
                  A
                </span>
                Action * (the meat of your answer)
              </label>
              <textarea
                id="story-action"
                required
                rows={4}
                maxLength={5000}
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="What YOU did: design choices, trade-offs evaluated, alignment with stakeholders, technical execution."
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="story-result"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-accent-green/15 text-[11px] font-bold text-accent-green">
                  R
                </span>
                Result *
              </label>
              <textarea
                id="story-result"
                required
                rows={3}
                maxLength={3000}
                value={result}
                onChange={(e) => setResult(e.target.value)}
                placeholder="Outcome, business/engineering impact, and what you changed long-term."
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="story-metrics"
                className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
              >
                Key Metrics & Numbers (optional)
              </label>
              <input
                id="story-metrics"
                type="text"
                maxLength={1000}
                value={metrics}
                onChange={(e) => setMetrics(e.target.value)}
                placeholder="e.g., p99 latency -42%, 99.99% uptime, $18k/mo infra saved, 0 rollbacks"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-jetbrains text-foreground placeholder:font-inter placeholder:text-text-tertiary focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3.5">
          <div>
            {story && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="rounded-lg border border-accent-red/50 bg-accent-red/15 px-3 py-1.5 text-xs font-semibold text-accent-red hover:bg-accent-red/25 transition-colors cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-foreground-muted hover:text-foreground cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-foreground-muted hover:border-accent-red/40 hover:text-accent-red transition-colors cursor-pointer"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-line bg-surface-muted px-4 py-2 text-xs font-medium text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="behavioral-story-form"
              disabled={saving}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-strong disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : story ? 'Save Changes' : 'Create Story'}
            </button>
          </div>
        </div>
      </div>
    </OverlayDialog>
  )
}
