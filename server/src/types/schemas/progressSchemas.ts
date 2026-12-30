import { z } from 'zod'

export const SolveBodySchema = z.object({
  title: z.string().optional(),
  category: z.string().optional(),
  difficulty: z.string().optional(),
  type: z.enum(['coding', 'mcq', 'trick', 'debug', 'ui']).optional(),
  executionTimeMs: z.number().min(0).optional(),
  memoryBytes: z.number().min(0).optional(),
  memoryUsageMb: z.number().min(0).optional(),
  acceptedCode: z.string().optional(),
  solveDurationMs: z.number().min(0).optional(),
})

export const AttemptBodySchema = z.object({
  title: z.string().optional(),
  category: z.string().optional(),
  difficulty: z.string().optional(),
  type: z.enum(['coding', 'mcq', 'trick', 'debug', 'ui']).optional(),
  executionTimeMs: z.number().min(0).optional(),
  memoryBytes: z.number().min(0).optional(),
  memoryUsageMb: z.number().min(0).optional(),
})

export const FollowUpProgressBodySchema = z.object({
  followUpIndex: z.number().int().min(0).max(20),
  passed: z.boolean(),
  executionTimeMs: z.number().min(0).optional(),
  memoryUsageMb: z.number().min(0).optional(),
})

const dateKey = z.iso.date()
const instant = z.iso.datetime({ offset: true })
const mapKey = z.string().min(1).max(128).regex(/^[^.$]+$/)
  .refine(key => !['__proto__', 'prototype', 'constructor'].includes(key))
const duration = z.number().nonnegative()
const count = z.number().int().nonnegative()
const legacyDate = z.union([dateKey, z.literal('')])
const solvedEntry = SolveBodySchema.extend({
  solvedAt: z.union([instant, legacyDate]).optional(),
  attempts: count.optional(),
  reviewInterval: count.optional(),
  lastReviewedAt: legacyDate.optional(),
  nextReviewDue: dateKey.optional(),
  runCount: count.optional(),
  runTimings: z.array(z.union([
    duration,
    z.object({ ms: duration, accepted: z.boolean().optional(), memoryMb: duration.optional() }),
  ])).optional(),
  recallCount: count.optional(),
  recallSkipped: count.optional(),
  lastRecalledAt: instant.optional(),
  firstSolveDurationMs: duration.optional(),
  bestSolveDurationMs: duration.optional(),
  lastSolveDurationMs: duration.optional(),
  acceptedSolveCount: count.optional(),
  complexityAttempts: count.optional(),
  complexityCorrectCount: count.optional(),
  lastTimeComplexity: z.string().max(64).optional(),
  lastSpaceComplexity: z.string().max(64).optional(),
  lastComplexityCorrect: z.boolean().optional(),
  lastComplexityCheckedAt: instant.optional(),
  followUpAttempts: count.optional(),
  followUpPassedCount: count.optional(),
  completedFollowUps: z.array(count).optional(),
  lastFollowUpAt: instant.optional(),
})

export const ImportBodySchema = z.object({
  version: z.literal(1).optional(),
  solvedProblems: z.record(mapKey, solvedEntry),
  lastActiveDate: legacyDate.optional(),
  currentStreak: z.number().int().min(0).optional(),
  longestStreak: z.number().int().min(0).optional(),
  dismissedBackupMilestone: z.number().int().min(0).optional(),
  dailyStreak: z.number().int().min(0).optional(),
  longestDailyStreak: z.number().int().min(0).optional(),
  lastDailySolvedAt: legacyDate.nullable().optional(),
  completedDailies: z.array(dateKey).optional(),
  readArticles: z.array(z.string()).optional(),
  bookmarkedArticles: z.array(z.string()).optional(),
  readingStreak: z.number().int().min(0).optional(),
  longestReadingStreak: z.number().int().min(0).optional(),
  lastArticleReadAt: z.union([legacyDate, instant]).nullable().optional(),
  articleNotes: z.record(mapKey, z.string()).optional(),
  articleQuizScores: z.record(mapKey, z.object({
    score: count, total: count, completedAt: instant,
  })).optional(),
  readingHistory: z
    .array(
      z.object({
        articleId: z.string().nullable().optional(),
        date: dateKey.nullable().optional(),
      }),
    )
    .optional(),
})

export type SolveBodyInput = z.infer<typeof SolveBodySchema>
export type AttemptBodyInput = z.infer<typeof AttemptBodySchema>
export type FollowUpProgressBodyInput = z.infer<typeof FollowUpProgressBodySchema>
export type ImportBodyInput = z.infer<typeof ImportBodySchema>
