import { create } from 'zustand'
import type { ArticleQuizQuestionResult } from '@/types/article'
import type { CategorySlug, Difficulty, ProblemType } from '@/types/problem'
import { fetchWithRetry } from '@/utils/apiClient'

export interface RunTiming {
  readonly ms: number
  readonly memoryMb?: number
  readonly accepted: boolean
}

export interface SolvedEntry {
  readonly solvedAt:         string
  readonly attempts:         number
  readonly title?:           string
  readonly category?:        CategorySlug
  readonly difficulty?:      Difficulty
  readonly type?:            ProblemType
  readonly reviewInterval?:  number
  readonly lastReviewedAt?:  string
  readonly nextReviewDue?:   string
  readonly executionTimeMs?: number
  readonly memoryUsageMb?:   number
  readonly memoryBytes?:     number
  readonly runCount?:        number
  readonly runTimings?:      readonly RunTiming[]
  readonly acceptedCode?:    string
  readonly recallCount?:     number
  readonly recallSkipped?:   number
  readonly lastRecalledAt?:  string
  readonly firstSolveDurationMs?: number
  readonly bestSolveDurationMs?:  number
  readonly lastSolveDurationMs?:  number
  readonly acceptedSolveCount?:   number
  readonly complexityAttempts?:      number
  readonly complexityCorrectCount?:  number
  readonly lastTimeComplexity?:      string
  readonly lastSpaceComplexity?:     string
  readonly lastComplexityCorrect?:   boolean
  readonly lastComplexityCheckedAt?: string
  readonly followUpAttempts?:        number
  readonly followUpPassedCount?:     number
  readonly completedFollowUps?:      readonly number[]
  readonly lastFollowUpAt?:          string
}

export interface ProblemMeta {
  readonly title: string
  readonly category: CategorySlug
  readonly difficulty: Difficulty
  readonly type?: ProblemType
}

interface ProgressState {
  solvedProblems:           Record<string, SolvedEntry>
  lastActiveDate:           string
  currentStreak:            number
  longestStreak:            number
  dismissedBackupMilestone: number
  dailyStreak:              number
  longestDailyStreak:       number
  completedDailies:         string[]
  readArticles:             string[]
  bookmarkedArticles:       string[]
  readingStreak:            number
  longestReadingStreak:     number
  lastArticleReadAt:        string
  readingHistory:           { articleId: string; date: string }[]
  articleNotes:             Record<string, string>
  articleQuizScores:        Record<string, { score: number; total: number; completedAt: string }>
  isLoaded:                 boolean
}

interface ProgressActions {
  loadProgress:           () => Promise<void>
  applyServerProgress:    (data: Omit<ProgressState, 'isLoaded'>) => void
  markSolved:             (id: string, meta?: ProblemMeta, executionTimeMs?: number, code?: string, memoryUsageMb?: number, memoryBytes?: number) => void
  incrementAttempts:      (id: string, executionTimeMs?: number, memoryUsageMb?: number, memoryBytes?: number, meta?: ProblemMeta) => void
  completeRecall:         (id: string) => Promise<void>
  skipRecall:             (id: string) => Promise<void>
  recordFollowUp:         (id: string, followUpIndex: number, passed: boolean, executionTimeMs?: number, memoryUsageMb?: number) => Promise<void>
  resetProgress:          () => void
  dismissBackupBanner:    (milestone: number) => void
  completeDailyChallenge: () => Promise<void>
  completeArticle:        (id: string) => Promise<void>
  toggleBookmarkArticle:  (id: string) => Promise<void>
  saveArticleNote:        (id: string, note: string) => Promise<void>
  submitArticleQuiz:      (id: string, answers: number[]) => Promise<{ score: number; total: number; percentage: number; passed: boolean; results: ArticleQuizQuestionResult[] }>
}

type ProgressStore = ProgressState & ProgressActions

const INITIAL_STATE: ProgressState = {
  solvedProblems:           {},
  lastActiveDate:           '',
  currentStreak:            0,
  longestStreak:            0,
  dismissedBackupMilestone: 0,
  dailyStreak:              0,
  longestDailyStreak:       0,
  completedDailies:         [],
  readArticles:             [],
  bookmarkedArticles:       [],
  readingStreak:            0,
  longestReadingStreak:     0,
  lastArticleReadAt:        '',
  readingHistory:           [],
  articleNotes:             {},
  articleQuizScores:        {},
  isLoaded:                 false,
}

const applyServerState = (
  data: Omit<ProgressState, 'isLoaded'>,
): Omit<ProgressState, 'isLoaded'> => data

export const useProgressStore = create<ProgressStore>()((set, get) => ({
  ...INITIAL_STATE,

  loadProgress: async () => {
    try {
      const response = await fetchWithRetry('/api/progress')
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      if (data) set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to load progress:', error)
      set({ isLoaded: true })
    }
  },

  applyServerProgress: (data) => {
    set({ ...applyServerState(data), isLoaded: true })
  },

  markSolved: (id, meta, executionTimeMs, code, memoryUsageMb, memoryBytes) => {
    const state = get()
    const existing = state.solvedProblems[id]

    const newTimings: RunTiming[] =
      executionTimeMs && executionTimeMs > 0
        ? [...(existing?.runTimings ?? []), { ms: executionTimeMs, memoryMb: memoryUsageMb, accepted: true }].slice(-20)
        : [...(existing?.runTimings ?? [])]

    const optimistic: SolvedEntry = {
      solvedAt:        existing?.solvedAt || new Date().toISOString(),
      attempts:        (existing?.attempts ?? 0) + 1,
      title:           meta?.title ?? existing?.title,
      category:        meta?.category ?? existing?.category,
      difficulty:      meta?.difficulty ?? existing?.difficulty,
      type:            meta?.type ?? existing?.type ?? 'coding',
      executionTimeMs: executionTimeMs ?? existing?.executionTimeMs,
      memoryUsageMb:   memoryUsageMb ?? existing?.memoryUsageMb,
      memoryBytes:     memoryBytes ?? existing?.memoryBytes,
      runCount:        (existing?.runCount ?? 0) + 1,
      runTimings:      newTimings,
      acceptedCode:    existing?.acceptedCode ?? code,
    }
    set({ solvedProblems: { ...state.solvedProblems, [id]: optimistic } })

    fetchWithRetry(`/api/progress/solve/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(meta ?? {}), executionTimeMs, memoryUsageMb, memoryBytes, acceptedCode: code }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`Server error: ${r.status}`)
        return r.json() as Promise<{ success: boolean; data: Omit<ProgressState, 'isLoaded'> }>
      })
      .then(({ data: serverData }) => {
        if (!serverData?.solvedProblems) return
        const localSolved = get().solvedProblems
        const mergedSolved = Object.fromEntries(
          Object.entries(serverData.solvedProblems as Record<string, SolvedEntry>).map(([k, v]) => [
            k,
            { ...v, acceptedCode: v.acceptedCode ?? localSolved[k]?.acceptedCode },
          ]),
        )
        set({ ...applyServerState(serverData), solvedProblems: mergedSolved, isLoaded: true })
      })
      .catch((error: unknown) => console.error('Failed to sync solve:', error))
  },

  incrementAttempts: (id, executionTimeMs, memoryUsageMb, memoryBytes, meta) => {
    const state = get()
    const existing = state.solvedProblems[id]

    const newTimings: RunTiming[] =
      executionTimeMs && executionTimeMs > 0
        ? [...(existing?.runTimings ?? []), { ms: executionTimeMs, memoryMb: memoryUsageMb, accepted: false }].slice(-20)
        : [...(existing?.runTimings ?? [])]

    const optimistic: SolvedEntry = {
      solvedAt:        existing?.solvedAt ?? '',
      attempts:        (existing?.attempts ?? 0) + 1,
      title:           meta?.title ?? existing?.title,
      category:        meta?.category ?? existing?.category,
      difficulty:      meta?.difficulty ?? existing?.difficulty,
      type:            meta?.type ?? existing?.type ?? 'coding',
      executionTimeMs: existing?.executionTimeMs,
      memoryUsageMb:   memoryUsageMb ?? existing?.memoryUsageMb,
      memoryBytes:     memoryBytes ?? existing?.memoryBytes,
      runTimings:      newTimings,
    }
    set({ solvedProblems: { ...state.solvedProblems, [id]: optimistic } })

    fetchWithRetry(`/api/progress/attempt/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(meta ?? {}), executionTimeMs, memoryUsageMb, memoryBytes }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`Server error: ${r.status}`)
        return r.json() as Promise<{ success: boolean; data: Omit<ProgressState, 'isLoaded'> }>
      })
      .then(({ data }) => {
        if (data) set({ ...applyServerState(data), isLoaded: true })
      })
      .catch((error: unknown) => console.error('Failed to sync attempt:', error))
  },

  completeRecall: async (id) => {
    const state = get()
    const existing = state.solvedProblems[id]
    if (!existing) return

    const optimistic: SolvedEntry = {
      ...existing,
      recallCount:    (existing.recallCount ?? 0) + 1,
      lastRecalledAt: new Date().toISOString(),
    }
    set({ solvedProblems: { ...state.solvedProblems, [id]: optimistic } })

    try {
      const response = await fetch(`/api/progress/recall/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to sync recall:', error)
    }
  },

  skipRecall: async (id) => {
    const state = get()
    const existing = state.solvedProblems[id]
    if (!existing) return

    const optimistic: SolvedEntry = {
      ...existing,
      recallSkipped: (existing.recallSkipped ?? 0) + 1,
    }
    set({ solvedProblems: { ...state.solvedProblems, [id]: optimistic } })

    try {
      const response = await fetch(`/api/progress/recall-skip/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to sync skip recall:', error)
    }
  },

  recordFollowUp: async (id, followUpIndex, passed, executionTimeMs, memoryUsageMb) => {
    const state = get()
    const existing = state.solvedProblems[id]
    const prevCompleted = existing?.completedFollowUps ?? []
    const nextCompleted = passed && !prevCompleted.includes(followUpIndex)
      ? [...prevCompleted, followUpIndex]
      : prevCompleted

    const optimistic: SolvedEntry = {
      ...existing,
      solvedAt: existing?.solvedAt ?? '',
      attempts: existing?.attempts ?? 0,
      followUpAttempts: (existing?.followUpAttempts ?? 0) + 1,
      followUpPassedCount: (existing?.followUpPassedCount ?? 0) + (passed ? 1 : 0),
      completedFollowUps: nextCompleted,
      lastFollowUpAt: new Date().toISOString(),
    }
    set({ solvedProblems: { ...state.solvedProblems, [id]: optimistic } })

    try {
      const response = await fetchWithRetry(`/api/progress/follow-up/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpIndex,
          passed,
          ...(executionTimeMs !== undefined ? { executionTimeMs } : {}),
          ...(memoryUsageMb !== undefined ? { memoryUsageMb } : {}),
        }),
      })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      if (data) set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to sync follow-up progress:', error)
    }
  },

  resetProgress: () => {
    set({ ...INITIAL_STATE, isLoaded: true })
    fetch('/api/progress', { method: 'DELETE' }).catch((error: unknown) =>
      console.error('Failed to reset progress:', error),
    )
  },

  dismissBackupBanner: (milestone) => {
    set({ dismissedBackupMilestone: milestone })
    fetch(`/api/progress/dismiss-banner/${milestone}`, { method: 'PUT' }).catch(
      (error: unknown) => console.error('Failed to dismiss banner:', error),
    )
  },

  completeDailyChallenge: async () => {
    try {
      const response = await fetch('/api/daily/complete', { method: 'POST' })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to complete daily challenge:', error)
    }
  },

  completeArticle: async (id) => {
    try {
      const response = await fetch(`/api/articles/complete/${id}`, { method: 'POST' })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to complete article:', error)
    }
  },

  toggleBookmarkArticle: async (id) => {
    const current = get().bookmarkedArticles || []
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    set({ bookmarkedArticles: next })

    try {
      const response = await fetch(`/api/articles/bookmark/${id}`, { method: 'POST' })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
      const { data } = (await response.json()) as { success: boolean; data: Omit<ProgressState, 'isLoaded'> }
      set({ ...applyServerState(data), isLoaded: true })
    } catch (error: unknown) {
      console.error('Failed to toggle bookmark:', error)
    }
  },

  saveArticleNote: async (id, note) => {
    const currentNotes = { ...get().articleNotes, [id]: note }
    set({ articleNotes: currentNotes })

    try {
      const response = await fetch(`/api/articles/notes/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      })
      if (!response.ok) throw new Error(`Server error: ${response.status}`)
    } catch (error: unknown) {
      console.error('Failed to save article note:', error)
    }
  },

  submitArticleQuiz: async (id, answers) => {
    const response = await fetch(`/api/articles/quiz/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers }),
    })
    if (!response.ok) throw new Error(`Server error: ${response.status}`)
    const json = await response.json()
    if (!json.success || !json.data) throw new Error(json.error || 'Quiz submission failed')

    const { score, total, percentage, passed, results, progress } = json.data
    if (progress) {
      set({ ...applyServerState(progress), isLoaded: true })
    } else {
      const scores = {
        ...get().articleQuizScores,
        [id]: { score, total, completedAt: new Date().toISOString() },
      }
      set({ articleQuizScores: scores })
    }

    return { score, total, percentage, passed, results }
  },
}))
