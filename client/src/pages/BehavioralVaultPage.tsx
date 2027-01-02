import React, { useMemo, useState } from 'react'
import {
  Plus,
  Timer,
  Search,
  ChevronDown,
  ChevronUp,
  Pencil,
  Building2,
  CalendarClock,
  CheckCircle2,
  Layers,
  MessageSquareQuote,
  Sparkles,
} from 'lucide-react'
import { PageContainer } from '@/components/ui/PageContainer'
import { StoryDrawer } from '@/components/behavioral/StoryDrawer'
import { QuickRecallModal } from '@/components/behavioral/QuickRecallModal'
import { useBehavioralStories } from '@/hooks/useBehavioralStories'
import {
  BEHAVIORAL_THEMES,
  THEME_META,
  type BehavioralStory,
  type BehavioralTheme,
  type CreateBehavioralStoryPayload,
  type RecallOutcome,
} from '@/types/behavioralStory'

type ThemeFilter = 'all' | BehavioralTheme

const formatDueLabel = (story: BehavioralStory, today: string): { label: string; urgent: boolean } => {
  if (story.isDue || story.nextReviewDue <= today) {
    return {
      label: story.practiceCount === 0 ? 'New · Due now' : 'Due now',
      urgent: true,
    }
  }
  const diffDays = Math.max(
    1,
    Math.round((Date.parse(story.nextReviewDue) - Date.parse(today)) / 86_400_000),
  )
  return {
    label: `In ${diffDays}d (${story.nextReviewDue})`,
    urgent: false,
  }
}

export const BehavioralVaultPage = (): React.JSX.Element => {
  const {
    stories,
    summary,
    today,
    loading,
    mutating,
    error,
    refetch,
    createStory,
    updateStory,
    deleteStory,
    recordPractice,
  } = useBehavioralStories()

  const [selectedTheme, setSelectedTheme] = useState<ThemeFilter>('all')
  const [dueOnly, setDueOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingStory, setEditingStory] = useState<BehavioralStory | null>(null)

  const [recallQueue, setRecallQueue] = useState<BehavioralStory[] | null>(null)

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return stories.filter((story) => {
      if (selectedTheme !== 'all' && !story.themes.includes(selectedTheme)) {
        return false
      }
      if (dueOnly && !story.isDue) {
        return false
      }
      if (q) {
        const hay = [
          story.title,
          story.prompt,
          story.situation,
          story.task,
          story.action,
          story.result,
          story.metrics,
          ...story.companies,
          ...story.themes,
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [stories, selectedTheme, dueOnly, searchQuery])

  const openCreateDrawer = () => {
    setEditingStory(null)
    setDrawerOpen(true)
  }

  const openEditDrawer = (story: BehavioralStory) => {
    setEditingStory(story)
    setDrawerOpen(true)
  }

  const handleSaveStory = async (
    payload: CreateBehavioralStoryPayload,
    existingId?: string,
  ) => {
    if (existingId) {
      await updateStory(existingId, payload)
    } else {
      await createStory(payload)
    }
  }

  const handleStartQuickRecall = (singleStory?: BehavioralStory) => {
    if (singleStory) {
      setRecallQueue([singleStory])
      return
    }
    const due = filteredStories.filter((story) => story.isDue)
    const queue = due.length > 0 ? due : filteredStories
    if (queue.length > 0) {
      setRecallQueue(queue)
    }
  }

  const handleRateStory = async (
    storyId: string,
    outcome: RecallOutcome,
    durationSeconds: number,
  ) => {
    await recordPractice(storyId, outcome, durationSeconds)
  }

  return (
    <PageContainer className="flex flex-col gap-5 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-accent">
            <MessageSquareQuote size={14} />
            <span>FAANG Behavioral Prep</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            STAR Story Vault
          </h1>
          <p className="text-xs sm:text-sm text-foreground-muted max-w-2xl">
            Map your engineering projects to core leadership themes in STAR format and drill 2-minute spaced-recall prompts before onsite loops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={stories.length === 0}
            onClick={() => handleStartQuickRecall()}
            className="inline-flex items-center gap-2 rounded-lg border border-accent-amber/40 bg-accent-amber/10 px-3.5 py-2 text-xs font-semibold text-accent-amber hover:bg-accent-amber/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Timer size={14} />
            <span>
              Quick Recall
              {summary.dueCount > 0 ? ` (${summary.dueCount} due)` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer"
          >
            <Plus size={14} />
            New Story
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-foreground-muted">
            <span>Total Stories</span>
            <Layers size={13} className="text-accent-blue" />
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground tnum">
            {summary.totalStories}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-foreground-muted">
            <span>Due for Recall</span>
            <CalendarClock
              size={13}
              className={summary.dueCount > 0 ? 'text-accent-amber' : 'text-accent-green'}
            />
          </div>
          <div
            className={`mt-1 text-2xl font-bold tnum ${
              summary.dueCount > 0 ? 'text-accent-amber' : 'text-accent-green'
            }`}
          >
            {summary.dueCount}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-foreground-muted">
            <span>Theme Coverage</span>
            <Sparkles size={13} className="text-accent-purple" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-foreground tnum">
              {summary.coveredThemesCount}
            </span>
            <span className="text-xs text-foreground-muted tnum">
              / {BEHAVIORAL_THEMES.length} themes
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-foreground-muted">
            <span>Practice Reps</span>
            <CheckCircle2 size={13} className="text-accent-green" />
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground tnum">
            {summary.totalPractices}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-muted p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTheme('all')}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              selectedTheme === 'all'
                ? 'border-line-strong bg-surface-elevated text-foreground'
                : 'border-transparent text-foreground-muted hover:bg-surface hover:text-foreground'
            }`}
          >
            All <span className="ml-1 text-[10px] opacity-75 tnum">{summary.totalStories}</span>
          </button>

          {BEHAVIORAL_THEMES.map((theme) => {
            const count = summary.themeCounts[theme] ?? 0
            const active = selectedTheme === theme
            return (
              <button
                key={theme}
                type="button"
                onClick={() => setSelectedTheme(active ? 'all' : theme)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? THEME_META[theme].badgeClass
                    : 'border-transparent text-foreground-muted hover:bg-surface hover:text-foreground'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: THEME_META[theme].dotColor }}
                />
                <span>{theme}</span>
                <span className="text-[10px] opacity-75 tnum">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 border-t border-line pt-2.5">
          <div className="relative flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, prompts, companies, or STAR notes..."
              className="w-full rounded-lg border border-line bg-surface pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-text-tertiary focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setDueOnly((prev) => !prev)}
            aria-pressed={dueOnly}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              dueOnly
                ? 'border-accent-amber/40 bg-accent-amber/10 text-accent-amber'
                : 'border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground'
            }`}
          >
            <CalendarClock size={13} />
            Due for Recall Only
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-accent-red/40 bg-accent-red/10 px-4 py-3 text-xs text-accent-red"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded border border-accent-red/40 px-2.5 py-1 font-semibold hover:bg-accent-red/20 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stories List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-lg border border-line bg-surface-muted animate-pulse"
            />
          ))}
        </div>
      ) : filteredStories.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface-muted px-6 py-14 text-center">
          <div className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-foreground-muted">
            <MessageSquareQuote size={18} />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-sm font-semibold text-foreground">
              {stories.length === 0
                ? 'Your STAR Story Vault is empty'
                : 'No stories match the current filters'}
            </h2>
            <p className="text-xs text-foreground-muted">
              {stories.length === 0
                ? 'Build a bank of 6-8 strong engineering stories covering Conflict, Ambiguity, Failure, Ownership, Trade-off, and Mentorship.'
                : 'Clear your search or theme filter to see all saved stories.'}
            </p>
          </div>
          {stories.length === 0 ? (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer"
            >
              <Plus size={14} />
              Create Your First Story
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSelectedTheme('all')
                setDueOnly(false)
                setSearchQuery('')
              }}
              className="mt-1 rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-line-strong cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredStories.map((story) => {
            const isExpanded = expandedId === story.storyId
            const dueMeta = formatDueLabel(story, today)

            return (
              <article
                key={story.storyId}
                className="rounded-lg border border-line bg-surface-muted transition-colors hover:border-line-strong"
              >
                <div className="p-4 flex flex-col gap-3">
                  {/* Top Row */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {story.themes.map((theme) => (
                          <span
                            key={theme}
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${THEME_META[theme].badgeClass}`}
                          >
                            {theme}
                          </span>
                        ))}
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold tnum ${
                            dueMeta.urgent
                              ? 'border-accent-amber/35 bg-accent-amber/10 text-accent-amber'
                              : 'border-line bg-surface text-foreground-muted'
                          }`}
                        >
                          {dueMeta.label}
                        </span>
                      </div>

                      <h2 className="text-sm sm:text-base font-semibold text-foreground leading-snug">
                        {story.title}
                      </h2>

                      <p className="text-xs text-foreground-muted line-clamp-2">
                        {story.effectivePrompt}
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartQuickRecall(story)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors cursor-pointer"
                        title="Practice 2-minute recall for this story"
                      >
                        <Timer size={13} />
                        Practice
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditDrawer(story)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
                        title="Edit story"
                      >
                        <Pencil size={13} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : story.storyId)
                        }
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Collapse STAR details' : 'Expand STAR details'}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-foreground-muted hover:border-line-strong hover:text-foreground transition-colors cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Metrics & Metadata Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-[11px] text-foreground-muted">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {story.metrics && (
                        <span className="truncate rounded border border-accent-green/25 bg-accent-green/5 px-2 py-0.5 font-jetbrains text-[11px] text-accent-green max-w-md">
                          {story.metrics}
                        </span>
                      )}
                      {story.companies.map((company) => (
                        <span
                          key={company}
                          className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-foreground-muted"
                        >
                          <Building2 size={10} />
                          {company}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 tnum shrink-0">
                      <span>Practiced {story.practiceCount}×</span>
                      <span>Interval {story.reviewInterval}d</span>
                    </div>
                  </div>
                </div>

                {/* Expanded STAR Breakdown */}
                {isExpanded && (
                  <div className="border-t border-line bg-surface px-4 py-4 grid grid-cols-1 md:grid-cols-2 gap-3 rounded-b-lg">
                    <div className="rounded-lg border border-line bg-surface-muted p-3 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-blue">
                        Situation
                      </span>
                      <p className="text-xs leading-relaxed text-foreground-muted whitespace-pre-wrap">
                        {story.situation}
                      </p>
                    </div>

                    <div className="rounded-lg border border-line bg-surface-muted p-3 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-purple">
                        Task
                      </span>
                      <p className="text-xs leading-relaxed text-foreground-muted whitespace-pre-wrap">
                        {story.task}
                      </p>
                    </div>

                    <div className="rounded-lg border border-line bg-surface-muted p-3 space-y-1 md:col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-amber">
                        Action
                      </span>
                      <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                        {story.action}
                      </p>
                    </div>

                    <div className="rounded-lg border border-line bg-surface-muted p-3 space-y-1 md:col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-green">
                        Result
                      </span>
                      <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                        {story.result}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* Create / Edit Drawer */}
      {drawerOpen && (
        <StoryDrawer
          story={editingStory}
          saving={mutating}
          onClose={() => setDrawerOpen(false)}
          onSave={handleSaveStory}
          onDelete={deleteStory}
        />
      )}

      {/* 2-Minute Quick Recall Modal */}
      {recallQueue && (
        <QuickRecallModal
          queue={recallQueue}
          mutating={mutating}
          onRate={handleRateStory}
          onClose={() => setRecallQueue(null)}
        />
      )}
    </PageContainer>
  )
}
