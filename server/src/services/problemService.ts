import { type Types } from 'mongoose'
import { env } from '../config/env'
import { BadRequestError, NotFoundError } from '../middleware/AppError'
import * as problemRepo from '../repositories/problemRepository'
import {
  codeRunnerService,
  sanitizeExecutionResult,
  type RunnerTestCase,
} from './codeRunner'
import * as aiService from './aiService'
import {
  buildPostAttemptReview,
  evaluateHintReveal,
  getProgressiveHintMetadata,
  type ProgressiveHintProblemInput,
} from '../utils/progressiveHints'
import * as progressRepo from '../repositories/progressRepository'
import * as studyListRepo from '../repositories/studyListRepository'
import * as noteRepo from '../repositories/noteRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import { USER_ID } from '../constants'
import { DEFAULT_BOOKMARKS_LIST_ID } from '../models/StudyList'
import { invalidateDailyProblemCache } from './dailyService'
import { getOrLoadCatalogCache, invalidateCatalogCache } from '../utils/catalogCache'
import { throwIfAborted } from '../utils/requestContext'
import { escapeRegex, validateProblem, type ValidationError } from '../utils/problem-validation'
import {
  shouldUseTextSearch,
  buildTextSearchFilter,
  buildRegexSearchFilter,
} from '../utils/problemSearch'
import { parsePagination } from '../utils/pagination'
import { resolveProblemIdFilter } from '../utils/studyList'
import type {
  CreateProblemInput,
  EvaluateProblemInput,
  PatchProblemInput,
  RevealHintRequestInput,
  PostAttemptReviewRequestInput,
} from '../types/schemas/problemSchemas'
import { type ParsedQs } from 'qs'

export interface ProblemListOptions {
  query:        ParsedQs
  category?:    string
  difficulty?:  string
  search?:      string
  type?:        string
  patternTag?:  string
  collectionId?: string
  company?:     string
  recency?:     '30d' | '3m' | '6m' | '1y' | 'all'
  minFrequency?: string
  sort?:        'default' | 'frequency' | 'recency'
  studyListId?: string
  status?: string
}

export interface ProblemListResult {
  problems:   unknown[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

type RawTest = { hidden?: boolean; expected?: unknown; [key: string]: unknown }

const stripHiddenExpected = (tests: RawTest[]): RawTest[] =>
  tests.map((t) => (t.hidden ? { ...t, expected: null } : t))

export const listProblems = async (opts: ProblemListOptions, userId = USER_ID): Promise<ProblemListResult> => {
  const {
    query,
    category,
    difficulty,
    search,
    type,
    patternTag,
    collectionId,
    company,
    recency,
    minFrequency,
    sort,
    studyListId,
    status,
  } = opts
  const pagination = parsePagination(query)

  const baseFilter: Record<string, unknown> = {}
  if (category)     baseFilter.category     = category
  if (difficulty)   baseFilter.difficulty   = difficulty
  if (patternTag)   baseFilter.patternTag   = patternTag
  if (collectionId) baseFilter.collectionId = collectionId
  if (company)      baseFilter.companies    = company
  if (type === 'coding')        baseFilter.type = { $in: ['coding', null] }
  else if (type === 'practice') baseFilter.type = { $in: ['coding', 'debug', 'ui', null] }
  else if (type === 'quiz')     baseFilter.type = { $in: ['mcq', 'trick'] }
  else if (type)                baseFilter.type = type

  let listProblemIds: string[] | null = null
  if (studyListId) {
    const list =
      studyListId === DEFAULT_BOOKMARKS_LIST_ID
        ? await studyListRepo.ensureDefaultBookmarks(userId)
        : await studyListRepo.findById(studyListId, userId)
    listProblemIds = list ? list.problemIds : []
  }

  const solvedIds =
    status === 'solved' || status === 'unsolved'
      ? await progressRepo.findSolvedProblemIds(userId)
      : []

  const idFilter = resolveProblemIdFilter(listProblemIds, status, solvedIds)
  if (idFilter) {
    baseFilter.id = idFilter
  }

  const parsedMinFreq = minFrequency ? Number.parseInt(minFrequency, 10) : undefined
  const useCompanyStatsPipeline = Boolean(
    company &&
      ((recency && recency !== 'all') ||
        (parsedMinFreq !== undefined && Number.isFinite(parsedMinFreq)) ||
        sort === 'frequency' ||
        sort === 'recency'),
  )

  const trimmedSearch = search?.trim() ?? ''
  let problems: unknown[]
  let total: number

  if (useCompanyStatsPipeline && company) {
    const searchFilter = trimmedSearch ? buildRegexSearchFilter(trimmedSearch) : {}
    ;[problems, total] = await problemRepo.findPublishedByCompanyWithStats(
      { ...baseFilter, ...searchFilter },
      pagination,
      {
        company,
        recency,
        minFrequency: parsedMinFreq,
        sort: sort ?? 'frequency',
      },
    )
  } else if (trimmedSearch && shouldUseTextSearch(trimmedSearch)) {
    const [textProblems, textTotal] = await problemRepo.findPublished(
      { ...baseFilter, ...buildTextSearchFilter(trimmedSearch) },
      pagination,
      { sortByTextScore: true },
    )
    if (textTotal > 0) {
      problems = textProblems
      total = textTotal
    } else {
      ;[problems, total] = await problemRepo.findPublished(
        { ...baseFilter, ...buildRegexSearchFilter(trimmedSearch) },
        pagination,
      )
    }
  } else if (trimmedSearch) {
    ;[problems, total] = await problemRepo.findPublished(
      { ...baseFilter, ...buildRegexSearchFilter(trimmedSearch) },
      pagination,
    )
  } else {
    ;[problems, total] = await problemRepo.findPublished(baseFilter, pagination)
  }

  return {
    problems,
    pagination: {
      page:       pagination.page,
      limit:      pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  }
}

export const getPatterns = () =>
  getOrLoadCatalogCache('patterns', () => problemRepo.aggregatePatterns())

export const getCategoryCounts = () =>
  getOrLoadCatalogCache('categoryCounts', () => problemRepo.aggregateCategoryCounts())

export const getCollectionCounts = () =>
  getOrLoadCatalogCache('collectionCounts', () => problemRepo.aggregateCollectionCounts())

export const getCompanyCounts = () =>
  getOrLoadCatalogCache('companyCounts', () => problemRepo.aggregateCompanyCounts())

export const getQuizStats = async (userId = USER_ID) => {
  const [quizzes, solvedSummaries] = await Promise.all([
    problemRepo.findQuizProblems(),
    progressRepo.findSolvedProblemSummaries(userId),
  ])

  const totalQuizzes = quizzes.length
  let totalMcq = 0
  let totalTrick = 0

  const byDifficulty: Record<string, { total: number; solved: number }> = {
    Beginner: { total: 0, solved: 0 },
    Easy:     { total: 0, solved: 0 },
    Medium:   { total: 0, solved: 0 },
    Hard:     { total: 0, solved: 0 },
  }

  const byCategory: Record<string, { total: number; solved: number }> = {}
  const patternCounts: Record<string, { total: number; solved: number }> = {}

  for (const q of quizzes) {
    if (q.type === 'trick') totalTrick++
    else totalMcq++

    const diff = (q.difficulty as string) || 'Medium'
    if (byDifficulty[diff]) {
      byDifficulty[diff].total++
    }

    const cat = (q.category as string) || 'other'
    if (!byCategory[cat]) byCategory[cat] = { total: 0, solved: 0 }
    byCategory[cat].total++

    const pat = (q.patternTag as string) || 'General'
    if (!patternCounts[pat]) patternCounts[pat] = { total: 0, solved: 0 }
    patternCounts[pat].total++
  }

  const solvedMap = new Map<string, { solvedAt?: string; attempts?: number }>()
  for (const entry of solvedSummaries) {
    if (entry.solvedAt) {
      solvedMap.set(entry.problemId, { solvedAt: entry.solvedAt, attempts: entry.attempts })
    }
  }

  let userSolved = 0
  let userSolvedMcq = 0
  let userSolvedTrick = 0
  let totalAttemptsOnSolved = 0

  const recentSolved: Array<{ id: string; title: string; type: string; solvedAt: string }> = []

  for (const q of quizzes) {
    const solvedEntry = solvedMap.get(q.id as string)
    if (solvedEntry) {
      userSolved++
      if (q.type === 'trick') userSolvedTrick++
      else userSolvedMcq++

      const diff = (q.difficulty as string) || 'Medium'
      if (byDifficulty[diff]) byDifficulty[diff].solved++

      const cat = (q.category as string) || 'other'
      if (byCategory[cat]) byCategory[cat].solved++

      const pat = (q.patternTag as string) || 'General'
      if (patternCounts[pat]) patternCounts[pat].solved++

      totalAttemptsOnSolved += solvedEntry.attempts ?? 1

      if (solvedEntry.solvedAt) {
        recentSolved.push({
          id: q.id as string,
          title: q.title as string,
          type: (q.type as string) || 'mcq',
          solvedAt: solvedEntry.solvedAt,
        })
      }
    }
  }

  recentSolved.sort((a, b) => new Date(b.solvedAt).getTime() - new Date(a.solvedAt).getTime())

  const completionRate = totalQuizzes > 0 ? Math.round((userSolved / totalQuizzes) * 1000) / 10 : 0
  const averageAttempts = userSolved > 0 ? Math.round((totalAttemptsOnSolved / userSolved) * 10) / 10 : 1

  const byPattern = Object.entries(patternCounts)
    .map(([pattern, data]) => ({ pattern, total: data.total, solved: data.solved }))
    .sort((a, b) => b.total - a.total)

  return {
    totalQuizzes,
    totalMcq,
    totalTrick,
    userSolved,
    userSolvedMcq,
    userSolvedTrick,
    completionRate,
    averageAttempts,
    byDifficulty,
    byCategory,
    byPattern,
    recentSolved: recentSolved.slice(0, 10),
  }
}

export const getProblemById = async (id: string) => {
  const doc = await problemRepo.findByIdPublishedWithMongoId(id)
  if (!doc) return null

  const { _id, ...problem } = doc
  const { prevId, nextId } = await problemRepo.findPrevNext(
    _id as Types.ObjectId,
    problem.type as string | undefined,
  )

  const rawFollowUps = Array.isArray(problem.followUps)
    ? (problem.followUps as unknown as Array<{ tests?: RawTest[]; [key: string]: unknown }>).map((fu) => ({
        ...fu,
        tests: Array.isArray(fu.tests) ? stripHiddenExpected(fu.tests) : fu.tests,
      }))
    : problem.followUps

  return {
    ...problem,
    tests: Array.isArray(problem.tests)
      ? stripHiddenExpected(problem.tests as unknown as RawTest[])
      : problem.tests,
    ...(rawFollowUps !== undefined ? { followUps: rawFollowUps } : {}),
    prevId,
    nextId,
  }
}

export const getProblemWorkspace = async (id: string, userId = USER_ID) => {
  const problemData = await getProblemById(id)
  if (!problemData) return null

  const [note, submissions] = await Promise.all([
    noteRepo.findByProblem(id, userId).catch(() => null),
    submissionRepo.findByProblem(id, userId).catch(() => []),
  ])

  const { prevId, nextId, ...problem } = problemData
  return {
    problem,
    prevId,
    nextId,
    note: note ?? null,
    submissions,
  }
}

export const getSubmitTests = async (id: string) => {
  const problem = await problemRepo.findTestsById(id)
  if (!problem) return null
  const allowHiddenInDevFallback =
    env.ALLOW_CLIENT_SUBMIT_FALLBACK === 'true' && env.NODE_ENV !== 'production'
  const rawTests = (problem.tests ?? []) as unknown as RawTest[]
  const tests = allowHiddenInDevFallback ? rawTests : stripHiddenExpected(rawTests)
  const followUpTests =
    Array.isArray(problem.followUps) && problem.followUps.length > 0
      ? problem.followUps.map((f) => {
          const fuTests = (f.tests ?? []) as unknown as RawTest[]
          return {
            tests: allowHiddenInDevFallback ? fuTests : stripHiddenExpected(fuTests),
            ...(f.functionName ? { functionName: f.functionName } : {}),
            ...(f.testRunnerWrapper ? { testRunnerWrapper: f.testRunnerWrapper } : {}),
          }
        })
      : undefined
  return {
    tests,
    ...(problem.testRunnerWrapper ? { testRunnerWrapper: problem.testRunnerWrapper } : {}),
    ...(followUpTests ? { followUpTests } : {}),
  }
}

export const evaluateProblemCode = async (
  id: string,
  input: EvaluateProblemInput,
) => {
  const problem = await problemRepo.findByIdPublished(id)
  if (!problem) {
    throw new NotFoundError('Problem not found')
  }

  let targetTests: RunnerTestCase[]
  let targetFunctionName: string | undefined
  let targetWrapper: string | undefined

  if (input.followUpIndex !== undefined) {
    const followUps = Array.isArray(problem.followUps) ? problem.followUps : []
    const followUp = followUps[input.followUpIndex]
    if (!followUp) {
      throw new NotFoundError('Follow-up stage not found')
    }
    targetTests = (followUp.tests ?? []) as unknown as RunnerTestCase[]
    targetFunctionName = followUp.functionName ?? problem.functionName ?? undefined
    targetWrapper = followUp.testRunnerWrapper ?? problem.testRunnerWrapper ?? undefined
  } else {
    targetTests = (problem.tests ?? []) as unknown as RunnerTestCase[]
    targetFunctionName = problem.functionName ?? undefined
    targetWrapper = problem.testRunnerWrapper ?? undefined
  }

  if (!targetFunctionName || targetTests.length === 0) {
    throw new BadRequestError('Problem does not have executable server-side tests')
  }

  const execution = await codeRunnerService.evaluateCode({
    code: input.code,
    functionName: targetFunctionName,
    tests: targetTests,
    testRunnerWrapper: targetWrapper,
  })

  return sanitizeExecutionResult(execution)
}

export const getProblemHints = async (id: string) => {
  const problem = await problemRepo.findByIdPublished(id)
  if (!problem) {
    throw new NotFoundError('Problem not found')
  }
  const steps = getProgressiveHintMetadata(problem as unknown as ProgressiveHintProblemInput)
  return {
    problemId: id,
    steps,
  }
}

export const revealProblemHint = async (id: string, input: RevealHintRequestInput) => {
  const problem = await problemRepo.findByIdPublished(id)
  if (!problem) {
    throw new NotFoundError('Problem not found')
  }
  return evaluateHintReveal({
    problem: problem as unknown as ProgressiveHintProblemInput,
    mode: input.mode,
    targetLevel: input.level,
    revealedLevels: input.revealedLevels,
    firstHintLevel: input.firstHintLevel,
    firstHintAt: input.firstHintAt,
    independentAttemptSealedAt: input.independentAttemptSealedAt,
    hasRecordedSubmission: input.hasRecordedSubmission,
    explicitGiveUp: input.explicitGiveUp,
    isSolved: input.isSolved,
    elapsedMs: input.elapsedMs,
    sessionId: input.sessionId,
    confirmSealIndependentAttempt: input.confirmSealIndependentAttempt,
  })
}

export const getPostAttemptReview = async (
  id: string,
  input: PostAttemptReviewRequestInput,
  signal?: AbortSignal,
) => {
  const problem = await problemRepo.findByIdPublished(id)
  if (!problem) {
    throw new NotFoundError('Problem not found')
  }

  const baseReview = buildPostAttemptReview({
    problem: problem as unknown as ProgressiveHintProblemInput,
    verdict: input.verdict,
    errorType: input.errorType,
    errorMessage: input.errorMessage,
    passedTests: input.passedTests,
    totalTests: input.totalTests,
    firstFailedTestIndex: input.firstFailedTestIndex,
    failedTests: input.failedTests,
    code: input.code,
    revealedLevels: input.revealedLevels,
    firstHintLevel: input.firstHintLevel,
    firstHintAt: input.firstHintAt,
    explicitGiveUp: input.explicitGiveUp,
    independentAttemptSealedAt: input.independentAttemptSealedAt,
  })

  const shouldCallAi =
    Boolean(input.aiOptIn) &&
    Boolean(input.consentToSendCode) &&
    input.provider !== 'off' &&
    input.provider !== 'fallback' &&
    Boolean(input.code && input.code.trim().length > 0)

  let aiReview: Awaited<ReturnType<typeof aiService.reviewAcceptedCode>> | null = null
  let aiTransmitted = false
  if (shouldCallAi && input.code) {
    aiReview = await aiService.reviewAcceptedCode(
      {
        problemId: id,
        problemTitle: problem.title,
        problemDescription: problem.description ?? undefined,
        patternTag: problem.patternTag,
        difficulty: problem.difficulty,
        optimalTimeComplexity: problem.optimalTimeComplexity ?? undefined,
        optimalSpaceComplexity: problem.optimalSpaceComplexity ?? undefined,
        code: input.code,
        accepted: input.verdict === 'Accepted',
        executionTimeMs: input.executionTimeMs,
        memoryUsageMb: input.memoryUsageMb,
        provider: input.provider === 'off' ? 'fallback' : input.provider,
        consentToSendCode: true,
        mode: input.mode,
      },
      signal,
    )
    aiTransmitted = !aiReview.fallback
  }

  return {
    problemId: id,
    ...baseReview,
    aiTransmitted,
    aiReview,
  }
}

export const createProblem = async (doc: Record<string, unknown>) => {
  const result = await problemRepo.upsertOne(doc.id as string, doc)
  if (result.upsertedCount > 0) {
    invalidateDailyProblemCache()
    invalidateCatalogCache()
  }
  return { id: doc.id, created: result.upsertedCount > 0 }
}

export const bulkCreateProblems = async (problems: Record<string, unknown>[]) => {
  const result = await problemRepo.bulkUpsertOnInsert(problems)
  if (result.inserted > 0) {
    invalidateDailyProblemCache()
    invalidateCatalogCache()
  }
  return result
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export interface AdminListOptions {
  query:       ParsedQs
  status?:     string
  category?:   string
  difficulty?: string
  search?:     string
}

export const adminListProblems = async (opts: AdminListOptions) => {
  const { query, status, category, difficulty, search } = opts
  const pagination = parsePagination(query)

  const baseFilter: Record<string, unknown> = {}
  if (status)     baseFilter.status     = status
  if (category)   baseFilter.category   = category
  if (difficulty) baseFilter.difficulty = difficulty

  const trimmedSearch = search?.trim() ?? ''
  let problems: unknown[]
  let total: number

  if (trimmedSearch && shouldUseTextSearch(trimmedSearch)) {
    const [textProblems, textTotal] = await problemRepo.findAdmin(
      { ...baseFilter, ...buildTextSearchFilter(trimmedSearch) },
      pagination,
      { sortByTextScore: true },
    )
    if (textTotal > 0) {
      problems = textProblems
      total = textTotal
    } else {
      ;[problems, total] = await problemRepo.findAdmin(
        { ...baseFilter, ...buildRegexSearchFilter(trimmedSearch) },
        pagination,
      )
    }
  } else if (trimmedSearch) {
    ;[problems, total] = await problemRepo.findAdmin(
      { ...baseFilter, ...buildRegexSearchFilter(trimmedSearch) },
      pagination,
    )
  } else {
    ;[problems, total] = await problemRepo.findAdmin(baseFilter, pagination)
  }

  return {
    problems,
    pagination: {
      page:       pagination.page,
      limit:      pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  }
}

export const adminGetStats = async () => {
  const [byStatus, byCategory] = await problemRepo.aggregateAdminStats()
  return { byStatus, byCategory }
}

export const adminCreateProblem = async (doc: CreateProblemInput) => {
  const errors = validateProblem(doc as Record<string, unknown>)
  if (errors.length > 0) return { errors }

  const escapedTitle = escapeRegex(doc.title)
  const duplicate = await problemRepo.findDuplicate(doc.id, escapedTitle, doc.functionName)
  if (duplicate) return { duplicate }

  const problem = await problemRepo.createOne(doc as Record<string, unknown>)
  invalidateDailyProblemCache()
  invalidateCatalogCache()
  return { id: problem.id }
}

export const adminBulkCreate = async (items: CreateProblemInput[], signal?: AbortSignal) => {
  throwIfAborted(signal)
  const inserted:   string[] = []
  const duplicates: Array<{ index: number; id: string; matchedId: string }> = []
  const invalid:    Array<{ index: number; id?: string; errors: ValidationError[] }> = []

  const validItems: Array<{ index: number; doc: CreateProblemInput }> = []
  for (let i = 0; i < items.length; i++) {
    const doc = items[i]
    if (!doc) continue

    const errors = validateProblem(doc as Record<string, unknown>)
    if (errors.length > 0) {
      invalid.push({ index: i, id: doc.id, errors })
      continue
    }
    validItems.push({ index: i, doc })
  }

  throwIfAborted(signal)
  const existing = await problemRepo.findDuplicatesBatch(
    validItems.map(({ doc }) => doc.id),
    validItems.map(({ doc }) => escapeRegex(doc.title)),
    validItems
      .map(({ doc }) => doc.functionName?.trim())
      .filter((fn): fn is string => Boolean(fn)),
    signal,
  )

  throwIfAborted(signal)

  const seenIds = new Map<string, string>()
  const seenTitles = new Map<string, string>()
  const seenFunctions = new Map<string, string>()
  for (const row of existing) {
    seenIds.set(row.id, row.id)
    seenTitles.set(row.title.toLowerCase(), row.id)
    if (row.functionName) seenFunctions.set(row.functionName, row.id)
  }

  const toInsert: Record<string, unknown>[] = []
  for (const { index, doc } of validItems) {
    const fn = doc.functionName?.trim()
    const matchedId =
      seenIds.get(doc.id) ??
      seenTitles.get(doc.title.toLowerCase()) ??
      (fn ? seenFunctions.get(fn) : undefined)

    if (matchedId) {
      duplicates.push({ index, id: doc.id, matchedId })
      continue
    }

    seenIds.set(doc.id, doc.id)
    seenTitles.set(doc.title.toLowerCase(), doc.id)
    if (fn) seenFunctions.set(fn, doc.id)

    toInsert.push(doc as Record<string, unknown>)
    inserted.push(doc.id)
  }

  if (toInsert.length > 0) {
    await problemRepo.createMany(toInsert)
    invalidateDailyProblemCache()
    invalidateCatalogCache()
  }

  return {
    summary:    { inserted: inserted.length, duplicates: duplicates.length, invalid: invalid.length },
    inserted,
    duplicates,
    invalid,
  }
}

export const adminGetProblemById = (id: string) => problemRepo.findAdminById(id)

export const adminPatchProblem = async (id: string, updates: PatchProblemInput) => {
  const updated = await problemRepo.patchOne(id, updates as Record<string, unknown>)
  if (updated) {
    invalidateCatalogCache()
    if (updates.status !== undefined) invalidateDailyProblemCache()
  }
  return updated
}

export const adminDeleteProblem = async (id: string) => {
  const result = await problemRepo.deleteOne(id)
  if (result.deletedCount > 0) {
    invalidateDailyProblemCache()
    invalidateCatalogCache()
  }
  return result
}

export const adminSetStatus = async (id: string, status: 'published' | 'draft') => {
  const updated = await problemRepo.setStatus(id, status)
  if (updated) {
    invalidateDailyProblemCache()
    invalidateCatalogCache()
  }
  return updated
}
