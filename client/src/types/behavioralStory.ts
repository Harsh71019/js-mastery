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

export interface BehavioralStory {
  storyId: string
  title: string
  prompt: string
  effectivePrompt: string
  situation: string
  task: string
  action: string
  result: string
  metrics: string
  themes: BehavioralTheme[]
  companies: string[]
  reviewInterval: number
  lastPracticedAt: string | null
  nextReviewDue: string
  practiceCount: number
  lastRecallQuality: RecallOutcome | null
  isDue: boolean
  createdAt?: string
  updatedAt?: string
}

export interface BehavioralVaultSummary {
  totalStories: number
  dueCount: number
  practicedStories: number
  totalPractices: number
  coveredThemesCount: number
  themeCounts: Record<BehavioralTheme, number>
}

export interface BehavioralStoriesResponse {
  today: string
  summary: BehavioralVaultSummary
  stories: BehavioralStory[]
}

export interface CreateBehavioralStoryPayload {
  title: string
  prompt?: string
  situation: string
  task: string
  action: string
  result: string
  metrics?: string
  themes: BehavioralTheme[]
  companies?: string[]
}

export type UpdateBehavioralStoryPayload = Partial<CreateBehavioralStoryPayload>

export interface PracticeBehavioralStoryResponse {
  story: BehavioralStory
  recall: {
    reviewInterval: number
    lastPracticedAt: string
    nextReviewDue: string
    outcome: RecallOutcome
  }
}

export const THEME_META: Record<
  BehavioralTheme,
  { badgeClass: string; dotColor: string; samplePrompt: string }
> = {
  Conflict: {
    badgeClass: 'border-accent-red/30 bg-accent-red/10 text-accent-red',
    dotColor: '#ef4444',
    samplePrompt:
      'Tell me about a time you strongly disagreed with a teammate or manager on a technical direction. How did you resolve it?',
  },
  Ambiguity: {
    badgeClass: 'border-accent-purple/30 bg-accent-purple/10 text-accent-purple',
    dotColor: '#a855f7',
    samplePrompt:
      'Tell me about a project where requirements were unclear or kept changing. How did you drive clarity and deliver?',
  },
  Failure: {
    badgeClass: 'border-accent-amber/30 bg-accent-amber/10 text-accent-amber',
    dotColor: '#eab308',
    samplePrompt:
      'Tell me about a significant technical mistake or production outage you caused. What did you learn and change?',
  },
  Ownership: {
    badgeClass: 'border-accent-blue/30 bg-accent-blue/10 text-accent-blue',
    dotColor: '#3b82f6',
    samplePrompt:
      'Tell me about a time you took ownership of a problem outside your immediate scope to protect the team or customers.',
  },
  'Trade-off': {
    badgeClass: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400',
    dotColor: '#22d3ee',
    samplePrompt:
      'Tell me about a difficult architectural or product trade-off you made under tight constraints. Why did you choose that path?',
  },
  Mentorship: {
    badgeClass: 'border-accent-green/30 bg-accent-green/10 text-accent-green',
    dotColor: '#22c55e',
    samplePrompt:
      'Tell me about a time you mentored or unblocked a teammate and helped level up their engineering impact.',
  },
}

export const FAANG_COMPANY_PRESETS = [
  'Amazon',
  'Google',
  'Meta',
  'Apple',
  'Microsoft',
  'Netflix',
  'Stripe',
  'Uber',
] as const
