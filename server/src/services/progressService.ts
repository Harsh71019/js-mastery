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
import { USER_ID } from '../constants'
import {
  REVIEW_INTERVAL_MULTIPLIER,
  RECALL_INTERVAL_MULTIPLIER,
  RECALL_ELIGIBLE_INTERVAL,
  RECALL_MIN_HOURS_SINCE_SOLVE,
} from '../constants/review'
import type { FollowUpProgressBodyInput, ImportBodyInput } from '../types/schemas/progressSchemas'

export type RunTiming = { ms: number; memoryMb?: number; accepted: boolean }

export type SolveBody = {
  title?: string
  category?: string
  difficulty?: string
  type?: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
  executionTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  acceptedCode?: string
  solveDurationMs?: number
}

export type AttemptMeta = {
  title?: string
  category?: string
  difficulty?: string
  type?: 'coding' | 'mcq' | 'trick' | 'debug' | 'ui'
}

const normalizeExecutionMs = (ms?: number): number | undefined =>
  typeof ms === 'number' && Number.isFinite(ms) && ms > 0
    ? +ms.toFixed(2)
    : undefined

const normalizeSolveDurationMs = (ms?: number): number | undefined =>
  typeof ms === 'number' && Number.isFinite(ms) && ms > 0
    ? Math.round(ms)
    : undefined

export const getProgress = async (userId = USER_ID) => {
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({}, userId),
  ])
  return serializeProgress(doc, problems)
}

export const solveProgress = (problemId: string, body: SolveBody, session?: ClientSession, userId = USER_ID) => {
  const solve = () => saveSolve(problemId, body, session, userId)
  return session ? solve() : progressRepo.retryProgressWrite(solve)
}

const saveSolve = async (problemId: string, body: SolveBody, session?: ClientSession, userId = USER_ID) => {
  const { title, category, difficulty, executionTimeMs, memoryBytes, memoryUsageMb, acceptedCode, solveDurationMs } = body

  const validExecutionTimeMs = normalizeExecutionMs(executionTimeMs)
  const validSolveDurationMs = normalizeSolveDurationMs(solveDurationMs)

  const now = new Date()
  const today = practiceDate(now)
  const [dailyProblemId, doc, existing] = await Promise.all([
    getDailyProblemId(today, session),
    progressRepo.findOrCreate(session, userId),
    progressRepo.findProblemProgress(problemId, { session }, userId),
  ])
  const isFirstSolve = !existing?.solvedAt

  const review = computeNextReview(
    isFirstSolve ? 1 : (existing?.reviewInterval ?? 1),
    true,
    today,
    REVIEW_INTERVAL_MULTIPLIER,
  )

  const streak = getUpdatedStreak(
    { currentStreak: doc.currentStreak, longestStreak: doc.longestStreak, lastActiveDate: doc.lastActiveDate },
    today,
  )
  doc.currentStreak  = streak.currentStreak
  doc.longestStreak  = streak.longestStreak
  doc.lastActiveDate = streak.lastActiveDate

  if (dailyProblemId === problemId) markDailyComplete(doc, today)

  await doc.save({ session })

  const setFields: Record<string, unknown> = {
    solvedAt:       existing?.solvedAt || now.toISOString(),
    type:           (body.type ?? existing?.type ?? 'coding') as 'coding' | 'mcq' | 'trick' | 'debug' | 'ui',
    reviewInterval: review.reviewInterval,
    lastReviewedAt: review.lastReviewedAt,
    nextReviewDue:  review.nextReviewDue,
  }
  if (title !== undefined) setFields.title = title
  if (category !== undefined) setFields.category = category
  if (difficulty !== undefined) setFields.difficulty = difficulty
  if (validExecutionTimeMs !== undefined) setFields.executionTimeMs = validExecutionTimeMs
  if (memoryBytes !== undefined) setFields.memoryBytes = memoryBytes
  if (memoryUsageMb !== undefined) setFields.memoryUsageMb = memoryUsageMb
  if (acceptedCode !== undefined) setFields.acceptedCode = acceptedCode
  if (validSolveDurationMs !== undefined) {
    setFields.lastSolveDurationMs = validSolveDurationMs
    if (existing?.firstSolveDurationMs === undefined) {
      setFields.firstSolveDurationMs = validSolveDurationMs
    }
    const prevBest = existing?.bestSolveDurationMs
    setFields.bestSolveDurationMs =
      typeof prevBest === 'number' && prevBest > 0
        ? Math.min(prevBest, validSolveDurationMs)
        : validSolveDurationMs
  }

  const update: Record<string, unknown> = {
    $set: setFields,
    $inc: { attempts: 1, runCount: 1, acceptedSolveCount: 1 },
    $setOnInsert: {
      userId,
      problemId,
      recallCount: 0,
      recallSkipped: 0,
    },
  }
  if (validExecutionTimeMs !== undefined) {
    update.$push = {
      runTimings: {
        $each: [{ ms: validExecutionTimeMs, memoryMb: memoryUsageMb, accepted: true }],
        $slice: -20,
      },
    }
  }

  await progressRepo.upsertProblemProgress(problemId, update, session, userId)
  const problems = await progressRepo.findAllProblemProgress({ session }, userId)
  return serializeProgress(doc, problems)
}

export const attemptProgress = async (
  problemId: string,
  executionTimeMs?: number,
  memoryUsageMb?: number,
  memoryBytes?: number,
  session?: ClientSession,
  meta?: AttemptMeta,
  userId = USER_ID,
) => {
  const validMs = normalizeExecutionMs(executionTimeMs)

  const setFields: Record<string, unknown> = {}
  if (meta?.title !== undefined) setFields.title = meta.title
  if (meta?.category !== undefined) setFields.category = meta.category
  if (meta?.difficulty !== undefined) setFields.difficulty = meta.difficulty
  if (meta?.type !== undefined) setFields.type = meta.type
  if (memoryBytes !== undefined) setFields.memoryBytes = memoryBytes
  if (memoryUsageMb !== undefined) setFields.memoryUsageMb = memoryUsageMb

  const update: Record<string, unknown> = {
    $inc: { attempts: 1, runCount: 1 },
    $setOnInsert: {
      userId,
      problemId,
      solvedAt: '',
      reviewInterval: 1,
      recallCount: 0,
      recallSkipped: 0,
      ...(meta?.type === undefined ? { type: 'coding' } : {}),
    },
  }
  if (Object.keys(setFields).length > 0) update.$set = setFields
  if (validMs !== undefined) {
    update.$push = {
      runTimings: {
        $each: [{ ms: validMs, memoryMb: memoryUsageMb, accepted: false }],
        $slice: -20,
      },
    }
  }

  await progressRepo.upsertProblemProgress(problemId, update, session, userId)
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(session, userId),
    progressRepo.findAllProblemProgress({ session }, userId),
  ])
  return serializeProgress(doc, problems)
}

export const recordAcceptedSolveTiming = async (
  problemId: string,
  solveDurationMs?: number,
  session?: ClientSession,
  userId = USER_ID,
) => {
  const validSolveDurationMs = normalizeSolveDurationMs(solveDurationMs)
  const existing = await progressRepo.findProblemProgress(problemId, { session }, userId)
  const setFields: Record<string, unknown> = {}
  if (validSolveDurationMs !== undefined) {
    setFields.lastSolveDurationMs = validSolveDurationMs
    if (existing?.firstSolveDurationMs === undefined) {
      setFields.firstSolveDurationMs = validSolveDurationMs
    }
    const prevBest = existing?.bestSolveDurationMs
    setFields.bestSolveDurationMs =
      typeof prevBest === 'number' && prevBest > 0
        ? Math.min(prevBest, validSolveDurationMs)
        : validSolveDurationMs
  }

  const update: Record<string, unknown> = {
    $inc: { acceptedSolveCount: 1 },
    ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
    $setOnInsert: {
      userId,
      problemId,
      solvedAt: '',
      attempts: 0,
      runCount: 0,
      reviewInterval: 1,
      recallCount: 0,
      recallSkipped: 0,
      type: 'coding',
    },
  }
  await progressRepo.upsertProblemProgress(problemId, update, session, userId)
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(session, userId),
    progressRepo.findAllProblemProgress({ session }, userId),
  ])
  return serializeProgress(doc, problems)
}

export const recallProgress = async (problemId: string, userId = USER_ID) => {
  const existing = await progressRepo.findProblemProgress(problemId, {}, userId)
  if (!existing?.solvedAt) throw new NotFoundError('Solved problem progress not found')

  const today = practiceDate()
  const review = computeNextReview(existing.reviewInterval ?? 1, true, today, RECALL_INTERVAL_MULTIPLIER)
  const updated = await progressRepo.updateProblemProgress(problemId, {
    $set: {
      reviewInterval: review.reviewInterval,
      lastReviewedAt: review.lastReviewedAt,
      nextReviewDue:  review.nextReviewDue,
      lastRecalledAt: new Date().toISOString(),
    },
    $inc: { recallCount: 1 },
  }, undefined, userId)
  if (!updated) throw new NotFoundError('Solved problem progress not found')

  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({}, userId),
  ])
  return serializeProgress(doc, problems)
}

export const skipRecallProgress = async (problemId: string, userId = USER_ID) => {
  const updated = await progressRepo.updateProblemProgress(problemId, {
    $inc: { recallSkipped: 1 },
  }, undefined, userId)
  if (!updated) throw new NotFoundError('Solved problem progress not found')

  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({}, userId),
  ])
  return serializeProgress(doc, problems)
}

export const recordFollowUpProgress = async (
  problemId: string,
  body: FollowUpProgressBodyInput,
  userId = USER_ID,
) => {
  const { followUpIndex, passed } = body
  const inc: Record<string, number> = { followUpAttempts: 1 }
  const setFields: Record<string, unknown> = { lastFollowUpAt: new Date().toISOString() }
  if (passed) {
    inc.followUpPassedCount = 1
  }

  const update: Record<string, unknown> = {
    $inc: inc,
    $set: setFields,
    $setOnInsert: {
      userId,
      problemId,
      solvedAt: '',
      attempts: 0,
      reviewInterval: 1,
      runCount: 0,
      recallCount: 0,
      recallSkipped: 0,
      type: 'coding',
    },
  }
  if (passed) {
    update.$addToSet = { completedFollowUps: followUpIndex }
  }

  await progressRepo.upsertProblemProgress(problemId, update, undefined, userId)
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({}, userId),
  ])
  return serializeProgress(doc, problems)
}

export const resetProgress = (userId = USER_ID) => progressRepo.resetOne(userId)

export const getReviewQueue = async (userId = USER_ID) => {
  const today = practiceDate()
  const records = await progressRepo.findDueReviews(today, userId)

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

  for (const entry of records) {
    if (!entry.solvedAt) continue
    const interval = entry.reviewInterval ?? 1
    const nextDue  = entry.nextReviewDue ?? today
    if (nextDue <= today && !isMastered(interval)) {
      const hoursSinceSolved = entry.solvedAt ? differenceInHours(new Date(), new Date(entry.solvedAt)) : 0
      const isRecallDue = interval >= RECALL_ELIGIBLE_INTERVAL && hoursSinceSolved >= RECALL_MIN_HOURS_SINCE_SOLVE

      due.push({
        id:             entry.problemId,
        title:          entry.title ?? entry.problemId,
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

export const getActivity = async (userId = USER_ID) => {
  const [solved, doc] = await Promise.all([
    progressRepo.findSolvedProblemSummaries(userId),
    progressRepo.findOneLean(userId),
  ])
  const solvedMap = new Map(solved.map((entry) => [entry.problemId, { solvedAt: entry.solvedAt }]))
  return getDailyActivity(
    solvedMap,
    (doc?.readingHistory ?? []) as unknown as { articleId?: string; date?: string }[],
  )
}

export const getExecutionTimes = async (userId = USER_ID) => {
  const records = await progressRepo.findExecutionTimeRecords(userId)

  const entries = records.map((entry) => ({
    id:              entry.problemId,
    title:           entry.title ?? entry.problemId,
    category:        entry.category ?? '',
    difficulty:      entry.difficulty ?? '',
    executionTimeMs: entry.executionTimeMs,
    solvedAt:        entry.solvedAt ? (entry.solvedAt.split('T')[0] ?? '') : '',
  }))

  entries.sort((a, b) => a.solvedAt.localeCompare(b.solvedAt))
  return { entries }
}

export const dismissBanner = (milestone: number, userId = USER_ID) => progressRepo.retryProgressWrite(async () => {
  const doc = await progressRepo.findOrCreate(undefined, userId)
  doc.dismissedBackupMilestone = milestone
  await doc.save()
  const problems = await progressRepo.findAllProblemProgress({}, userId)
  return serializeProgress(doc, problems)
})

export const importProgress = async (body: ImportBodyInput, userId = USER_ID) => {
  const updatePayload: Record<string, unknown> = {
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

  const [doc, problems] = await Promise.all([
    progressRepo.replaceProgress(updatePayload, userId),
    progressRepo.replaceAllProblemProgress(body.solvedProblems as Record<string, Record<string, unknown>>, userId),
  ])
  return serializeProgress(doc!, problems)
}

export const exportProgress = async (userId = USER_ID) => {
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({ includeAcceptedCode: true }, userId),
  ])
  const data     = { version: 1, ...serializeProgress(doc, problems) }
  const filename = `js-trainer-progress-${practiceDate()}.json`
  return { data, filename }
}
