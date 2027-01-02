import { dateAfter } from './daily'
import { MAX_REVIEW_INTERVAL } from './review'

export const BEHAVIORAL_THEMES = [
  'Conflict',
  'Ambiguity',
  'Failure',
  'Ownership',
  'Trade-off',
  'Mentorship',
] as const

export type BehavioralTheme = (typeof BEHAVIORAL_THEMES)[number]

export type RecallOutcome = 'again' | 'good' | 'easy'

export const THEME_DEFAULT_PROMPTS: Record<BehavioralTheme, readonly string[]> = {
  Conflict: [
    'Tell me about a time you strongly disagreed with a teammate or manager on a technical direction. How did you resolve it?',
    'Describe a situation where you had to push back on a product or stakeholder requirement with data.',
  ],
  Ambiguity: [
    'Tell me about a project where requirements were unclear or kept changing. How did you drive clarity and deliver?',
    'Describe a time you had to make a high-stakes engineering decision without complete information.',
  ],
  Failure: [
    'Tell me about a significant technical mistake or production outage you caused. What did you learn and change?',
    'Describe a project that missed its goal or deadline. How did you own the outcome?',
  ],
  Ownership: [
    'Tell me about a time you took ownership of a problem outside your immediate scope to protect the team or customers.',
    'Describe a situation where you noticed a systemic bottleneck or tech debt and drove the fix end to end.',
  ],
  'Trade-off': [
    'Tell me about a difficult architectural or product trade-off you made under tight constraints. Why did you choose that path?',
    'Describe a time you deliberately chose a simpler short-term solution over an ideal long-term design (or vice versa).',
  ],
  Mentorship: [
    'Tell me about a time you mentored or unblocked a teammate and helped level up their engineering impact.',
    'Describe how you raised the technical bar on your team through code reviews, design docs, or onboarding.',
  ],
}

export interface BehavioralRecallResult {
  reviewInterval: number
  lastPracticedAt: string
  nextReviewDue: string
  outcome: RecallOutcome
}

export const computeBehavioralRecall = (
  currentInterval: number,
  outcome: RecallOutcome,
  today: string,
): BehavioralRecallResult => {
  const safeCurrent = Number.isFinite(currentInterval) && currentInterval >= 1 ? currentInterval : 1

  let nextInterval: number
  if (outcome === 'again') {
    nextInterval = 1
  } else if (outcome === 'easy') {
    nextInterval = Math.min(Math.max(3, Math.round(safeCurrent * 3)), MAX_REVIEW_INTERVAL)
  } else {
    nextInterval = Math.min(Math.max(2, Math.round(safeCurrent * 2)), MAX_REVIEW_INTERVAL)
  }

  return {
    reviewInterval: nextInterval,
    lastPracticedAt: today,
    nextReviewDue: dateAfter(today, nextInterval),
    outcome,
  }
}

export const isStoryDue = (nextReviewDue: string, today: string): boolean =>
  nextReviewDue <= today

export interface RecallSortableStory {
  storyId: string
  nextReviewDue: string
  practiceCount: number
  lastPracticedAt: string | null
}

export const sortRecallQueue = <T extends RecallSortableStory>(
  stories: readonly T[],
  today: string,
): T[] => {
  return [...stories].sort((a, b) => {
    const aDue = isStoryDue(a.nextReviewDue, today)
    const bDue = isStoryDue(b.nextReviewDue, today)
    if (aDue !== bDue) return aDue ? -1 : 1
    if (a.nextReviewDue !== b.nextReviewDue) {
      return a.nextReviewDue.localeCompare(b.nextReviewDue)
    }
    if (a.practiceCount !== b.practiceCount) {
      return a.practiceCount - b.practiceCount
    }
    return a.storyId.localeCompare(b.storyId)
  })
}

export const resolveStoryPrompt = (story: {
  storyId: string
  prompt?: string
  themes: readonly BehavioralTheme[]
}): string => {
  const custom = story.prompt?.trim()
  if (custom) return custom
  const primaryTheme = story.themes[0] ?? 'Ownership'
  const prompts = THEME_DEFAULT_PROMPTS[primaryTheme]
  let hash = 0
  for (let i = 0; i < story.storyId.length; i++) {
    hash = (hash * 31 + story.storyId.charCodeAt(i)) >>> 0
  }
  return prompts[hash % prompts.length] ?? prompts[0] ?? 'Tell me about a challenging engineering project.'
}

export interface BehavioralVaultSummary {
  totalStories: number
  dueCount: number
  practicedStories: number
  totalPractices: number
  coveredThemesCount: number
  themeCounts: Record<BehavioralTheme, number>
}

export const buildVaultSummary = (
  stories: ReadonlyArray<{
    themes: readonly BehavioralTheme[]
    nextReviewDue: string
    practiceCount: number
  }>,
  today: string,
): BehavioralVaultSummary => {
  const themeCounts = Object.fromEntries(
    BEHAVIORAL_THEMES.map((theme) => [theme, 0]),
  ) as Record<BehavioralTheme, number>

  let dueCount = 0
  let practicedStories = 0
  let totalPractices = 0

  for (const story of stories) {
    if (isStoryDue(story.nextReviewDue, today)) dueCount++
    if (story.practiceCount > 0) practicedStories++
    totalPractices += story.practiceCount
    for (const theme of story.themes) {
      if (theme in themeCounts) {
        themeCounts[theme] += 1
      }
    }
  }

  const coveredThemesCount = BEHAVIORAL_THEMES.filter((theme) => themeCounts[theme] > 0).length

  return {
    totalStories: stories.length,
    dueCount,
    practicedStories,
    totalPractices,
    coveredThemesCount,
    themeCounts,
  }
}
