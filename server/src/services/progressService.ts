import { differenceInHours } from 'date-fns'
import type { ClientSession } from 'mongoose'
import { practiceDate, daysBetween } from '../utils/daily'
import * as progressRepo from '../repositories/progressRepository'
import { NotFoundError } from '../middleware/AppError'
import { getUpdatedStreak } from '../utils/streak'
import { computeNextReview, isMastered } from '../utils/review'
import { serializeProgress } from '../utils/serializeProgress'
import { getDailyActivity } from '../utils/activity'
import { markDailyComplete, getDailyProblemId } from './dailyService'
import { 
  REVIEW_INTERVAL_MULTIPLIER, 
  RECALL_INTERVAL_MULTIPLIER, 
  RECALL_ELIGIBLE_INTERVAL,
  RECALL_MIN_HOURS_SINCE_SOLVE
} from '../constants/review'
import type { ImportBodyInput } from '../types/schemas/progressSchemas'

export type RunTiming = { ms: number; memoryMb?: number; accepted: boolean }

export type SolveBody = {
  title?: string
  category?: string
  difficulty?: string
  type?: 'coding' | 'mcq' | 'trick'
  executionTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  acceptedCode?: string
}

export type AttemptMeta = {
  title?: string
  category?: string
  difficulty?: string
  type?: 'coding' | 'mcq' | 'trick'
}

const normalizeExecutionMs = (ms?: number): number | undefined =>
  typeof ms === 'number' && Number.isFinite(ms) && ms > 0
    ? +ms.toFixed(2)
    : undefined

export const getProgress = async () => {
  const doc = await progressRepo.findOrCreate()
  return serializeProgress(doc)
}

export const solveProgress = (problemId: string, body: SolveBody, session?: ClientSession) => {
  const solve = () => saveSolve(problemId, body, session)
  return session ? solve() : progressRepo.retryProgressWrite(solve)
}

const saveSolve = async (problemId: string, body: SolveBody, session?: ClientSession) => {
  const { title, category, difficulty, executionTimeMs, memoryBytes, memoryUsageMb, acceptedCode } = body

  const validExecutionTimeMs = normalizeExecutionMs(executionTimeMs)

  const now = new Date()
  const today = practiceDate(now)
  const dailyProblemId = await getDailyProblemId(today, session)
  const doc = await progressRepo.findOrCreate(session)
  const existing = doc.solvedProblems.get(problemId)
  const isFirstSolve = !existing?.solvedAt

  const prevTimings  = (existing?.runTimings ?? []) as RunTiming[]
  const nextTimings: RunTiming[] = validExecutionTimeMs !== undefined
    ? [...prevTimings, { ms: validExecutionTimeMs, memoryMb: memoryUsageMb, accepted: true }].slice(-20)
    : prevTimings

  const review = computeNextReview(
    isFirstSolve ? 1 : (existing?.reviewInterval ?? 1),
    true,
    today,
    REVIEW_INTERVAL_MULTIPLIER
  )

  doc.solvedProblems.set(problemId, {
    solvedAt:        existing?.solvedAt || now.toISOString(),
    attempts:        (existing?.attempts ?? 0) + 1,
    title:           title ?? existing?.title,
    category:        category ?? existing?.category,
    difficulty:      difficulty ?? existing?.difficulty,
    type:            (body.type ?? (existing as { type?: 'coding' | 'mcq' | 'trick' })?.type ?? 'coding') as 'coding' | 'mcq' | 'trick',
    reviewInterval:  review.reviewInterval,
    lastReviewedAt:  review.lastReviewedAt,
    nextReviewDue:   review.nextReviewDue,
    executionTimeMs: validExecutionTimeMs ?? existing?.executionTimeMs,
    memoryBytes:     memoryBytes ?? existing?.memoryBytes,
    memoryUsageMb:   memoryUsageMb ?? existing?.memoryUsageMb,
    runCount:        (existing?.runCount ?? 0) + 1,
    runTimings:      nextTimings,
    acceptedCode:    acceptedCode ?? existing?.acceptedCode,
    recallCount:     existing?.recallCount ?? 0,
    recallSkipped:   existing?.recallSkipped ?? 0,
    lastRecalledAt:  existing?.lastRecalledAt,
  })

  const streak = getUpdatedStreak(
    { currentStreak: doc.currentStreak, longestStreak: doc.longestStreak, lastActiveDate: doc.lastActiveDate },
    today,
  )
  doc.currentStreak  = streak.currentStreak
  doc.longestStreak  = streak.longestStreak
  doc.lastActiveDate = streak.lastActiveDate

  if (dailyProblemId === problemId) markDailyComplete(doc, today)

  await doc.save()
  return serializeProgress(doc)
}

export const attemptProgress = (
  problemId: string,
  executionTimeMs?: number,
  memoryUsageMb?: number,
  memoryBytes?: number,
  session?: ClientSession,
  meta?: AttemptMeta,
) => {
  const attempt = () => saveAttempt(problemId, executionTimeMs, memoryUsageMb, memoryBytes, session, meta)
  return session ? attempt() : progressRepo.retryProgressWrite(attempt)
}

const saveAttempt = async (
  problemId: string,
  executionTimeMs?: number,
  memoryUsageMb?: number,
  memoryBytes?: number,
  session?: ClientSession,
  meta?: AttemptMeta,
) => {
  const validMs = normalizeExecutionMs(executionTimeMs)

  const doc      = await progressRepo.findOrCreate(session)
  const existing = doc.solvedProblems.get(problemId)

  const prevTimings = (existing?.runTimings ?? []) as RunTiming[]
  const nextTimings: RunTiming[] = validMs !== undefined
    ? [...prevTimings, { ms: validMs, memoryMb: memoryUsageMb, accepted: false }].slice(-20)
    : prevTimings

  doc.solvedProblems.set(problemId, {
    solvedAt:        existing?.solvedAt ?? '',
    attempts:        (existing?.attempts ?? 0) + 1,
    title:           meta?.title ?? existing?.title,
    category:        meta?.category ?? existing?.category,
    difficulty:      meta?.difficulty ?? existing?.difficulty,
    type:            (meta?.type ?? (existing as { type?: 'coding' | 'mcq' | 'trick' })?.type ?? 'coding') as 'coding' | 'mcq' | 'trick',
    reviewInterval:  existing?.reviewInterval ?? 1,
    lastReviewedAt:  existing?.lastReviewedAt,
    nextReviewDue:   existing?.nextReviewDue,
    executionTimeMs: existing?.executionTimeMs,
    memoryBytes:     memoryBytes ?? existing?.memoryBytes,
    memoryUsageMb:   memoryUsageMb ?? existing?.memoryUsageMb,
    runCount:        (existing?.runCount ?? 0) + 1,
    runTimings:      nextTimings,
    acceptedCode:    existing?.acceptedCode,
    recallCount:     existing?.recallCount ?? 0,
    recallSkipped:   existing?.recallSkipped ?? 0,
    lastRecalledAt:  existing?.lastRecalledAt,
  })

  await doc.save()
  return serializeProgress(doc)
}

export const recallProgress = (problemId: string) => progressRepo.retryProgressWrite(async () => {
  const doc = await progressRepo.findOrCreate()
  const existing = doc.solvedProblems.get(problemId)
  if (!existing?.solvedAt) throw new NotFoundError('Solved problem progress not found')

  const today = practiceDate()
  const review = computeNextReview(existing.reviewInterval ?? 1, true, today, RECALL_INTERVAL_MULTIPLIER)
  const path = 'solvedProblems.' + problemId
  doc.set({
    [path + '.reviewInterval']: review.reviewInterval,
    [path + '.lastReviewedAt']: review.lastReviewedAt,
    [path + '.nextReviewDue']: review.nextReviewDue,
    [path + '.recallCount']: (existing.recallCount ?? 0) + 1,
    [path + '.lastRecalledAt']: new Date().toISOString(),
  })
  await doc.save()
  return serializeProgress(doc)
})

export const skipRecallProgress = (problemId: string) => progressRepo.retryProgressWrite(async () => {
  const doc = await progressRepo.findOrCreate()
  const existing = doc.solvedProblems.get(problemId)
  if (!existing?.solvedAt) throw new NotFoundError('Solved problem progress not found')

  doc.set('solvedProblems.' + problemId + '.recallSkipped', (existing.recallSkipped ?? 0) + 1)
  await doc.save()
  return serializeProgress(doc)
})

export const resetProgress = () => progressRepo.resetOne()

export const getReviewQueue = async () => {
  const doc   = await progressRepo.findOrCreate()
  const today = practiceDate()

  const due: {
    id:             string
    title:          string
    category:       string
    difficulty:     string
    nextReviewDue:  string
    reviewInterval: number
    daysOverdue:    number
    isRecallDue:    boolean
    recallCount:    number
  }[] = []

  for (const [id, entry] of doc.solvedProblems.entries()) {
    if (!entry?.solvedAt) continue
    const interval = entry.reviewInterval ?? 1
    const nextDue  = entry.nextReviewDue ?? today
    if (nextDue <= today && !isMastered(interval)) {
      const hoursSinceSolved = entry.solvedAt ? differenceInHours(new Date(), new Date(entry.solvedAt)) : 0
      const isRecallDue = interval >= RECALL_ELIGIBLE_INTERVAL && hoursSinceSolved >= RECALL_MIN_HOURS_SINCE_SOLVE

      due.push({
        id,
        title:          entry.title ?? id,
        category:       entry.category ?? '',
        difficulty:     entry.difficulty ?? 'Easy',
        nextReviewDue:  nextDue,
        reviewInterval: interval,
        daysOverdue:    daysBetween(today, nextDue),
        isRecallDue,
        recallCount:    entry.recallCount ?? 0,
      })
    }
  }

  due.sort((a, b) => b.daysOverdue - a.daysOverdue)
  return { due, total: due.length }
}

export const getActivity = async () => {
  const doc = await progressRepo.findOrCreate()
  return getDailyActivity(
    doc.solvedProblems as unknown as Map<string, { solvedAt?: string }>,
    doc.readingHistory as unknown as { articleId?: string; date?: string }[]
  )
}

export const getExecutionTimes = async () => {
  const doc = await progressRepo.findOrCreate()

  const entries: {
    id:              string
    title:           string
    category:        string
    difficulty:      string
    executionTimeMs: number
    solvedAt:        string
  }[] = []

  for (const [id, entry] of doc.solvedProblems.entries()) {
    if (typeof entry.executionTimeMs !== 'number') continue
    entries.push({
      id,
      title:           entry.title ?? id,
      category:        entry.category ?? '',
      difficulty:      entry.difficulty ?? '',
      executionTimeMs: entry.executionTimeMs,
      solvedAt:        entry.solvedAt ? (entry.solvedAt.split('T')[0] ?? '') : '',
    })
  }

  entries.sort((a, b) => a.solvedAt.localeCompare(b.solvedAt))
  return { entries }
}

export const dismissBanner = (milestone: number) => progressRepo.retryProgressWrite(async () => {
  const doc = await progressRepo.findOrCreate()
  doc.dismissedBackupMilestone = milestone
  await doc.save()
  return serializeProgress(doc)
})

export const importProgress = async (body: ImportBodyInput) => {
  const updatePayload: Record<string, unknown> = {
    solvedProblems:           body.solvedProblems,
    lastActiveDate:           body.lastActiveDate ?? '',
    currentStreak:            body.currentStreak ?? 0,
    longestStreak:            body.longestStreak ?? 0,
    dismissedBackupMilestone: body.dismissedBackupMilestone ?? 0,
  }

  if (body.dailyStreak !== undefined) updatePayload.dailyStreak = body.dailyStreak
  if (body.longestDailyStreak !== undefined) updatePayload.longestDailyStreak = body.longestDailyStreak
  if (body.lastDailySolvedAt !== undefined) updatePayload.lastDailySolvedAt = body.lastDailySolvedAt
  if (body.completedDailies !== undefined) updatePayload.completedDailies = body.completedDailies
  if (body.readArticles !== undefined) updatePayload.readArticles = body.readArticles
  if (body.bookmarkedArticles !== undefined) updatePayload.bookmarkedArticles = body.bookmarkedArticles
  if (body.readingStreak !== undefined) updatePayload.readingStreak = body.readingStreak
  if (body.longestReadingStreak !== undefined) updatePayload.longestReadingStreak = body.longestReadingStreak
  if (body.lastArticleReadAt !== undefined) updatePayload.lastArticleReadAt = body.lastArticleReadAt
  if (body.readingHistory !== undefined) updatePayload.readingHistory = body.readingHistory
  if (body.articleNotes !== undefined) updatePayload.articleNotes = body.articleNotes
  if (body.articleQuizScores !== undefined) updatePayload.articleQuizScores = body.articleQuizScores

  const doc = await progressRepo.replaceProgress(updatePayload)
  return serializeProgress(doc!)
}

export const exportProgress = async () => {
  const doc      = await progressRepo.findOrCreate()
  const data     = { version: 1, ...serializeProgress(doc) }
  const filename = `js-trainer-progress-${practiceDate()}.json`
  return { data, filename }
}
