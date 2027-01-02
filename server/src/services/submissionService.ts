import { createHash, randomUUID } from 'node:crypto'
import mongoose, { type ClientSession } from 'mongoose'
import { env } from '../config/env'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as telemetryRepo from '../repositories/telemetryRepository'
import {
  classifyNewSubmission,
  deriveHelpLevelFromTimeline,
  isAttemptAssisted,
  type AttemptRecordForProgression,
  type DeclaredExternalHelp,
  type HelpTimelineEvent,
  type SubmittedFileSnapshot,
} from '../utils/attemptHistory'
import {
  buildSubmissionModeSummary,
  type SubmissionModeSummary,
} from '../utils/practiceModes'
import type { ExecutionAuthority } from '../utils/independenceRule'
import { attemptProgress, recordAcceptedSolveTiming, solveProgress } from './progressService'
import { BadRequestError, ConflictError, NotFoundError } from '../middleware/AppError'
import * as submissionRepo from '../repositories/submissionRepository'
import { USER_ID, Verdict } from '../constants'
import { gradeComplexity } from '../utils/complexity'
import { serializeProgress } from '../utils/serializeProgress'
import { buildSolveRetentionSummary, type SolveRetentionSummary } from '../utils/solveTiming'
import {
  codeRunnerService,
  sanitizeExecutionResult,
  type RunnerTestCase,
  type SanitizedExecutionResult,
} from './codeRunner'
import { invalidateTelemetryDashboardCache } from './telemetryService'
import { notifyBranchbookSubmissionCommitted } from './branchbookLiveSyncService'

export const DISTRIBUTION_CACHE_TTL_MS = 60_000
const MAX_DISTRIBUTION_CACHE_ENTRIES = 200

export interface ProblemDistributionResult {
  problemId: string
  totalAccepted: number
  isBaseline: boolean
  summary: {
    bestRuntimeMs: number | null
    p50RuntimeMs: number | null
    p90RuntimeMs: number | null
    bestMemoryMb: number | null
  }
  runtimeDistribution: Array<{ label: string; min: number; max: number | null; count: number }>
  memoryDistribution: Array<{ label: string; min: number; max: number | null; count: number }>
}

const distributionCache = new Map<string, { value: ProblemDistributionResult; expiresAt: number }>()

export const invalidateProblemDistributionCache = (problemId?: string): void => {
  if (problemId) {
    distributionCache.delete(problemId)
  } else {
    distributionCache.clear()
  }
}

export const getProblemDistributionCacheSize = (): number => distributionCache.size

export interface CreateSubmissionInput {
  archive?: boolean
  submissionId?: string
  eventKey?: string
  variantId?: string
  attemptNumber?: number
  sessionId?: string
  recall?: boolean
  clientFallback?: boolean
  problemId: string
  verdict?: string
  code?: string
  query?: string
  files?: SubmittedFileSnapshot[]
  outcomeAuthority?: ExecutionAuthority
  practiceMode?: string
  autocompleteEnabled?: boolean | null
  pasteCount?: number
  pasteCharsTotal?: number
  declaredNoOutsideHelp?: boolean | null
  declaredExternalHelp?: DeclaredExternalHelp
  helpTimeline?: HelpTimelineEvent[]
  executionTimeMs?: number
  cpuTimeMs?: number
  memoryBytes?: number
  memoryUsageMb?: number
  passedTests?: number
  totalTests?: number
  firstFailedTestIndex?: number | null
  errorType?: string
  errorMessage?: string
  codeLines?: number
  codeChars?: number
  diffLines?: number
  solveDurationMs?: number
  timeToDiagnoseMs?: number
  usedHint?: boolean
  viewedSolution?: boolean
  usedMentor?: boolean
}

const isTransactionUnsupportedError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: number; codeName?: string; message?: string }
  return (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    (typeof err.message === 'string' && err.message.includes('Transaction numbers are only allowed on a replica set'))
  )
}

const normalizeDurationMs = (ms?: number): number | undefined =>
  typeof ms === 'number' && Number.isFinite(ms) && ms >= 0
    ? +ms.toFixed(2)
    : undefined

const computeBaselineBeats = (timeMs?: number, memMb?: number) => {
  let beatsRuntime = 85.0
  if (typeof timeMs === 'number' && timeMs >= 0) {
    if (timeMs <= 5) beatsRuntime = 96.5
    else if (timeMs <= 15) beatsRuntime = 89.2
    else if (timeMs <= 35) beatsRuntime = 81.4
    else if (timeMs <= 70) beatsRuntime = 68.7
    else if (timeMs <= 120) beatsRuntime = 52.3
    else beatsRuntime = 38.5
  }

  let beatsMemory = 78.0
  if (typeof memMb === 'number' && memMb > 0) {
    if (memMb <= 45) beatsMemory = 92.4
    else if (memMb <= 49) beatsMemory = 84.1
    else if (memMb <= 53) beatsMemory = 74.8
    else if (memMb <= 57) beatsMemory = 61.2
    else beatsMemory = 42.0
  }

  return { beatsRuntime, beatsMemory }
}

type SavedSubmission = NonNullable<Awaited<ReturnType<typeof submissionRepo.findBySubmissionId>>>

const summarize = (
  submission: Pick<SavedSubmission,
    'submissionId' | 'submittedAt' | 'verdict' | 'executionTimeMs' | 'memoryUsageMb' | 'beatsRuntime' | 'beatsMemory'
  > & {
    passedTests?: number | null
    totalTests?: number | null
    errorType?: string | null
    solveDurationMs?: number | null
    isRecall?: boolean | null
    practiceMode?: string | null
    autocompleteEnabled?: boolean | null
    pasteCount?: number | null
    pasteCharsTotal?: number | null
    declaredNoOutsideHelp?: boolean | null
    declaredExternalHelp?: {
      declared?: boolean | null
      sources?: readonly string[]
      declaredAt?: string | null
    } | null
  },
  progress?: object,
  retentionComparison?: SolveRetentionSummary,
  evaluation?: SanitizedExecutionResult,
) => {
  const modeSummary: SubmissionModeSummary = buildSubmissionModeSummary({
    mode: submission.practiceMode ?? (submission.isRecall ? 'independent' : 'practice'),
    autocompleteEnabled: submission.autocompleteEnabled,
    pasteCount: submission.pasteCount,
    pasteCharsTotal: submission.pasteCharsTotal,
    declaredNoOutsideHelp: submission.declaredNoOutsideHelp,
    declaredExternalHelp: submission.declaredExternalHelp,
  })
  return {
    submissionId: submission.submissionId,
    submittedAt: submission.submittedAt,
    verdict: submission.verdict,
    executionTimeMs: submission.executionTimeMs,
    memoryUsageMb: submission.memoryUsageMb,
    beatsRuntime: submission.beatsRuntime,
    beatsMemory: submission.beatsMemory,
    ...(typeof submission.solveDurationMs === 'number' ? { solveDurationMs: submission.solveDurationMs } : {}),
    ...(submission.isRecall ? { isRecall: true } : {}),
    ...(typeof submission.passedTests === 'number' ? { passedTests: submission.passedTests } : {}),
    ...(typeof submission.totalTests === 'number' ? { totalTests: submission.totalTests } : {}),
    ...(submission.errorType ? { errorType: submission.errorType } : {}),
    modeSummary,
    ...(retentionComparison ? { retentionComparison } : {}),
    ...(progress ? { progress } : {}),
    ...(evaluation ? { evaluation } : {}),
  }
}

type ResolvedSubmissionInput = Omit<CreateSubmissionInput, 'code'> & {
  code: string
  verdict: string
}

const serializeSubmissionCode = (input: Pick<CreateSubmissionInput, 'code' | 'query' | 'files'>): string => {
  if (input.code && input.code.length > 0) return input.code
  if (input.query && input.query.length > 0) return input.query
  if (input.files && input.files.length > 0) {
    return input.files.map((f) => `// file: ${f.path}\n${f.content}`).join('\n\n')
  }
  return ''
}

const saveSubmission = async (
  input: ResolvedSubmissionInput,
  submissionId: string,
  requestHash?: string,
  session?: ClientSession,
  userId = USER_ID,
) => {
  const {
    problemId,
    sessionId,
    verdict,
    code,
    executionTimeMs,
    cpuTimeMs,
    memoryBytes,
    memoryUsageMb,
    passedTests,
    totalTests,
    firstFailedTestIndex,
    errorType,
    errorMessage,
    codeLines,
    codeChars,
    diffLines,
    solveDurationMs,
    timeToDiagnoseMs,
    usedHint,
    viewedSolution,
    usedMentor,
  } = input
  const submittedAt = new Date().toISOString()
  const variantId = input.variantId ?? 'primary'
  const priorForVariant = await submissionRepo.findByProblemAndVariant(
    problemId,
    variantId,
    userId,
    session,
  )
  const classification = classifyNewSubmission(
    priorForVariant as unknown as AttemptRecordForProgression[],
    {
      submissionId,
      problemId,
      variantId,
      submittedAt,
      verdict,
      usedHint,
      viewedSolution,
      usedMentor,
      declaredExternalHelp: input.declaredExternalHelp,
      helpTimeline: input.helpTimeline,
      outcomeAuthority: input.outcomeAuthority,
    },
  )
  const attemptNumber = input.attemptNumber ?? priorForVariant.length + 1
  const outcomeAuthority: ExecutionAuthority = input.outcomeAuthority ?? 'unknown'
  const normalizedExecMs = normalizeDurationMs(executionTimeMs)
  const normalizedMemMb = typeof memoryUsageMb === 'number' && Number.isFinite(memoryUsageMb)
    ? +memoryUsageMb.toFixed(2)
    : undefined

  let beatsRuntime: number | undefined
  let beatsMemory: number | undefined

  if (verdict === Verdict.Accepted) {
    const { totalAccepted, slowerCount, higherMemoryCount } = await submissionRepo.computeBeatsFacet(
      problemId,
      normalizedExecMs,
      normalizedMemMb,
      session,
    )

    if (totalAccepted >= 2) {
      if (typeof normalizedExecMs === 'number') {
        beatsRuntime = Math.min(99.9, Math.max(1.0, +(((slowerCount + 0.5) / (totalAccepted + 1)) * 100).toFixed(1)))
      }
      if (typeof normalizedMemMb === 'number') {
        beatsMemory = Math.min(99.9, Math.max(1.0, +(((higherMemoryCount + 0.5) / (totalAccepted + 1)) * 100).toFixed(1)))
      }
    } else {
      const baseline = computeBaselineBeats(normalizedExecMs, normalizedMemMb)
      beatsRuntime = baseline.beatsRuntime
      beatsMemory = baseline.beatsMemory
    }
  }

  const saved = await submissionRepo.createOne({
    requestHash,
    archive: input.archive === true && verdict === Verdict.Accepted,
    problemId,
    submissionId,
    ...(input.eventKey ? { eventKey: input.eventKey } : {}),
    variantId,
    attemptNumber,
    sessionId,
    verdict,
    code,
    ...(input.query ? { query: input.query } : {}),
    ...(input.files ? { files: input.files } : {}),
    outcomeAuthority,
    ...(input.practiceMode ? { practiceMode: input.practiceMode } : {}),
    ...(typeof input.autocompleteEnabled === 'boolean'
      ? { autocompleteEnabled: input.autocompleteEnabled }
      : {}),
    ...(typeof input.pasteCount === 'number'
      ? { pasteCount: Math.max(0, Math.round(input.pasteCount)) }
      : {}),
    ...(typeof input.pasteCharsTotal === 'number'
      ? { pasteCharsTotal: Math.max(0, Math.round(input.pasteCharsTotal)) }
      : {}),
    ...(typeof input.declaredNoOutsideHelp === 'boolean'
      ? { declaredNoOutsideHelp: input.declaredNoOutsideHelp }
      : {}),
    ...(input.declaredExternalHelp ? { declaredExternalHelp: input.declaredExternalHelp } : {}),
    ...(input.helpTimeline ? { helpTimeline: input.helpTimeline } : {}),
    isFirstAttempt: classification.isFirstAttempt,
    isFirstPass: classification.isFirstPass,
    isAssistedCompletion: classification.isAssistedCompletion,
    isIndependentRetry: classification.isIndependentRetry,
    executionTimeMs: normalizedExecMs,
    cpuTimeMs: typeof cpuTimeMs === 'number' && Number.isFinite(cpuTimeMs) ? +cpuTimeMs.toFixed(2) : undefined,
    memoryBytes: typeof memoryBytes === 'number' && Number.isFinite(memoryBytes) ? Math.round(memoryBytes) : undefined,
    memoryUsageMb: normalizedMemMb,
    beatsRuntime,
    beatsMemory,
    submittedAt,
    passedTests,
    totalTests,
    firstFailedTestIndex: typeof firstFailedTestIndex === 'number' ? firstFailedTestIndex : undefined,
    errorType,
    errorMessage: errorMessage ? errorMessage.slice(0, 500) : undefined,
    codeLines: typeof codeLines === 'number' ? codeLines : code.split('\n').length,
    codeChars: typeof codeChars === 'number' ? codeChars : code.length,
    diffLines: typeof diffLines === 'number' && Number.isFinite(diffLines) ? Math.max(0, Math.round(diffLines)) : undefined,
    solveDurationMs: typeof solveDurationMs === 'number' && Number.isFinite(solveDurationMs) ? Math.round(solveDurationMs) : undefined,
    timeToDiagnoseMs: typeof timeToDiagnoseMs === 'number' && Number.isFinite(timeToDiagnoseMs) ? Math.round(timeToDiagnoseMs) : undefined,
    isRecall: input.recall === true,
    usedHint,
    viewedSolution,
    usedMentor,
  }, session, userId)

  if (sessionId) {
    const eventKey = input.eventKey ?? `submission:${submissionId}`
    const wasAssisted = isAttemptAssisted({
      submissionId,
      problemId,
      variantId,
      submittedAt,
      verdict,
      usedHint,
      viewedSolution,
      usedMentor,
      declaredExternalHelp: input.declaredExternalHelp,
      helpTimeline: input.helpTimeline,
      outcomeAuthority,
    })
    const helpLevelAtPass = deriveHelpLevelFromTimeline(input.helpTimeline ?? [], {
      beforeFirstPassOnly: true,
      declaredExternalHelp: input.declaredExternalHelp,
    })
    await telemetryRepo
      .freezeSubmissionSnapshotsOnSession(
        sessionId,
        {
          eventKey,
          variantId,
          firstSubmittedAttempt: {
            eventKey,
            recordedAt: submittedAt,
            verdict,
            outcomeAuthority,
            ...(input.code ? { code: input.code } : {}),
            ...(input.query ? { query: input.query } : {}),
            ...(input.files ? { files: input.files } : {}),
            ...(typeof passedTests === 'number' ? { passedTests } : {}),
            ...(typeof totalTests === 'number' ? { totalTests } : {}),
            ...(errorType ? { errorType } : {}),
            ...(typeof solveDurationMs === 'number'
              ? { activeMsAtAttempt: Math.round(solveDurationMs) }
              : {}),
          },
          ...(verdict === Verdict.Accepted
            ? {
                firstPass: {
                  eventKey,
                  recordedAt: submittedAt,
                  elapsedMs: typeof solveDurationMs === 'number' ? Math.round(solveDurationMs) : 0,
                  submissionId,
                  outcomeAuthority,
                  wasAssisted,
                  helpLevelAtPass: wasAssisted && helpLevelAtPass === 'none' ? 'hint' : helpLevelAtPass,
                  independenceStatusAtPass: wasAssisted
                    ? 'assisted'
                    : outcomeAuthority === 'unknown'
                      ? 'unknown'
                      : outcomeAuthority === 'self_reported'
                        ? 'unverified'
                        : 'independent',
                },
                outcomeLockedAt: submittedAt,
              }
            : {}),
        },
        userId,
      )
      .catch(() => undefined)
  }

  return saved
}

const shouldEvaluateOnServer = (
  problem: { type?: string | null; functionName?: string | null; tests?: unknown[] | null },
  clientFallback?: boolean,
): boolean => {
  if (
    clientFallback === true &&
    env.ALLOW_CLIENT_SUBMIT_FALLBACK === 'true' &&
    env.NODE_ENV !== 'production'
  ) {
    return false
  }
  const type = problem.type ?? 'coding'
  const isExecutableType = type === 'coding' || type === 'debug'
  return Boolean(
    isExecutableType &&
      problem.functionName &&
      Array.isArray(problem.tests) &&
      problem.tests.length > 0,
  )
}

const resolveAuthoritativeInput = async (
  input: CreateSubmissionInput,
  problem: {
    type?: string | null
    functionName?: string | null
    testRunnerWrapper?: string | null
    tests?: unknown[] | null
  },
): Promise<{
  resolved: ResolvedSubmissionInput
  evaluation?: SanitizedExecutionResult
}> => {
  const canonicalCode = serializeSubmissionCode(input)
  if (!canonicalCode) {
    throw new BadRequestError('One of code, query, or files is required')
  }

  if (shouldEvaluateOnServer(problem, input.clientFallback)) {
    const rawEvaluation = await codeRunnerService.evaluateCode({
      code: canonicalCode,
      functionName: problem.functionName!,
      tests: problem.tests as unknown as RunnerTestCase[],
      testRunnerWrapper: problem.testRunnerWrapper ?? undefined,
    })
    const evaluation = sanitizeExecutionResult(rawEvaluation)
    return {
      resolved: {
        ...input,
        code: canonicalCode,
        outcomeAuthority: input.outcomeAuthority ?? 'server_verified',
        verdict: evaluation.serverVerdict,
        executionTimeMs: evaluation.executionTimeMs,
        cpuTimeMs: evaluation.cpuTimeMs,
        memoryBytes: evaluation.memoryBytes,
        memoryUsageMb: evaluation.memoryUsageMb,
        passedTests: evaluation.passedTests,
        totalTests: evaluation.totalTests,
        firstFailedTestIndex: evaluation.firstFailedTestIndex,
        errorType: evaluation.errorType,
        errorMessage: evaluation.errorMessage,
      },
      evaluation,
    }
  }

  if (!input.verdict) {
    throw new BadRequestError('verdict is required for non-executable problem submissions')
  }

  return {
    resolved: {
      ...input,
      code: canonicalCode,
      outcomeAuthority: input.outcomeAuthority ?? (input.clientFallback ? 'client_sandbox' : 'unknown'),
      verdict: input.verdict,
    },
  }
}

const notifyBranchbookFromSavedSubmission = (
  userId: string,
  submission: {
    submissionId: string
    sessionId?: string | null
    problemId: string
    variantId?: string | null
    verdict: string
    submittedAt: string
    outcomeAuthority?: string | null
    attemptNumber?: number | null
    usedHint?: boolean | null
    viewedSolution?: boolean | null
    usedMentor?: boolean | null
    declaredExternalHelp?: {
      declared?: boolean | null
      sources?: readonly string[] | null
      declaredAt?: string | null
    } | null
    helpTimeline?: readonly unknown[] | null
    eventKey?: string | null
  },
): Promise<void> =>
  notifyBranchbookSubmissionCommitted({
    userId,
    submissionId: submission.submissionId,
    sessionId: submission.sessionId ?? null,
    problemId: submission.problemId,
    variantId: submission.variantId ?? null,
    verdict: submission.verdict,
    submittedAt: submission.submittedAt,
    outcomeAuthority: submission.outcomeAuthority ?? null,
    attemptNumber: submission.attemptNumber ?? null,
    usedHint: submission.usedHint ?? null,
    viewedSolution: submission.viewedSolution ?? null,
    usedMentor: submission.usedMentor ?? null,
    declaredExternalHelp: submission.declaredExternalHelp
      ? {
          declared: submission.declaredExternalHelp.declared ?? null,
          sources: Array.isArray(submission.declaredExternalHelp.sources)
            ? [...submission.declaredExternalHelp.sources]
            : [],
          declaredAt: submission.declaredExternalHelp.declaredAt ?? undefined,
        }
      : null,
    helpTimeline: Array.isArray(submission.helpTimeline)
      ? (submission.helpTimeline as unknown as HelpTimelineEvent[])
      : null,
    eventKey: submission.eventKey ?? null,
  })

export const createSubmission = async (input: CreateSubmissionInput, userId = USER_ID) => {
  const { submissionId, eventKey, archive, ...payload } = input
  const hasIdempotencyKey = Boolean(submissionId || eventKey)
  if (!hasIdempotencyKey) {
    const problem = await problemRepo.findByIdPublished(input.problemId)
    if (!problem) throw new NotFoundError('Problem not found')
    const { resolved, evaluation } = await resolveAuthoritativeInput(input, problem)
    const created = await saveSubmission(resolved, randomUUID(), undefined, undefined, userId)
    invalidateTelemetryDashboardCache(userId)
    if (created.verdict === Verdict.Accepted) {
      invalidateProblemDistributionCache(input.problemId)
    }
    await notifyBranchbookFromSavedSubmission(userId, created)
    const retentionComparison =
      created.verdict === Verdict.Accepted
        ? buildSolveRetentionSummary(await submissionRepo.findUserAcceptedTimings(input.problemId, undefined, userId))
        : undefined
    return summarize(created, undefined, retentionComparison, evaluation)
  }

  // The pairing cookie can change between retries. Only the original write sets archive.
  const requestHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex')
  const replay = (existing: SavedSubmission) => {
    if (existing.requestHash !== requestHash) {
      throw new ConflictError(
        eventKey ? 'Event key already used with different payload' : 'Submission ID already used',
      )
    }
    return summarize(existing)
  }
  const existing = submissionId
    ? await submissionRepo.findBySubmissionId(submissionId, undefined, userId)
    : await submissionRepo.findByEventKey(eventKey!, undefined, userId)
  if (existing) return replay(existing)
  const resolvedSubmissionId = submissionId ?? randomUUID()
  const problem = await problemRepo.findByIdPublished(input.problemId)
  if (!problem) throw new NotFoundError('Problem not found')

  const { resolved, evaluation } = await resolveAuthoritativeInput(input, problem)

  // Create the shared progress record outside the transaction if this is the first run.
  await progressRepo.findOrCreate(undefined, userId)

  const persist = async (session?: ClientSession) => {
    const saved = submissionId
      ? await submissionRepo.findBySubmissionId(submissionId, session, userId)
      : await submissionRepo.findByEventKey(eventKey!, session, userId)
    if (saved) return { result: replay(saved), committedSubmission: null }

    const submission = await saveSubmission(
      { ...resolved, archive },
      resolvedSubmissionId,
      requestHash,
      session,
      userId,
    )
    let updatedProgress: object | undefined
    try {
      if (resolved.verdict !== Verdict.Accepted) {
        updatedProgress = await attemptProgress(
          resolved.problemId,
          resolved.executionTimeMs,
          resolved.memoryUsageMb,
          resolved.memoryBytes,
          session,
          {
            title: problem.title,
            category: problem.category,
            difficulty: problem.difficulty,
            type: (problem.type as 'coding' | 'mcq' | 'trick' | 'debug' | 'ui') ?? 'coding',
          },
          userId,
        )
      } else if (!resolved.recall) {
        updatedProgress = await solveProgress(resolved.problemId, {
          title: problem.title,
          category: problem.category,
          difficulty: problem.difficulty,
          type: (problem.type as 'coding' | 'mcq' | 'trick' | 'debug' | 'ui') ?? 'coding',
          executionTimeMs: resolved.executionTimeMs,
          memoryBytes: resolved.memoryBytes,
          memoryUsageMb: resolved.memoryUsageMb,
          acceptedCode: resolved.code,
          solveDurationMs: resolved.solveDurationMs,
        }, session, userId)
      } else {
        updatedProgress = await recordAcceptedSolveTiming(
          resolved.problemId,
          resolved.solveDurationMs,
          session,
          userId,
        )
      }
    } catch (progressError) {
      // Without a replica-set transaction, roll back the submission so retries don't skip progress updates.
      if (!session) {
        await submissionRepo.deleteBySubmissionId(resolvedSubmissionId, userId).catch(() => undefined)
      }
      throw progressError
    }
    const retentionComparison =
      resolved.verdict === Verdict.Accepted
        ? buildSolveRetentionSummary(await submissionRepo.findUserAcceptedTimings(resolved.problemId, session, userId))
        : undefined
    return {
      result: summarize(submission, updatedProgress, retentionComparison, evaluation),
      committedSubmission: submission,
    }
  }

  try {
    const { result, committedSubmission } = await mongoose.connection.transaction(
      async (session) => persist(session),
    )
    invalidateTelemetryDashboardCache(userId)
    if (result.verdict === Verdict.Accepted) {
      invalidateProblemDistributionCache(input.problemId)
    }
    if (committedSubmission) {
      await notifyBranchbookFromSavedSubmission(userId, committedSubmission)
    }
    return result
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      const { result, committedSubmission } = await persist(undefined)
      invalidateTelemetryDashboardCache(userId)
      if (result.verdict === Verdict.Accepted) {
        invalidateProblemDistributionCache(input.problemId)
      }
      if (committedSubmission) {
        await notifyBranchbookFromSavedSubmission(userId, committedSubmission)
      }
      return result
    }
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      const saved = submissionId
        ? await submissionRepo.findBySubmissionId(submissionId, undefined, userId)
        : await submissionRepo.findByEventKey(eventKey!, undefined, userId)
      if (saved) return replay(saved)
    }
    throw error
  }
}

export const saveReflection = async (
  problemId: string,
  submissionId: string,
  reflection: submissionRepo.SubmissionReflectionUpdate,
  userId = USER_ID,
) => {
  const updated = await submissionRepo.updateReflection(problemId, submissionId, reflection, userId)
  if (updated) invalidateTelemetryDashboardCache(userId)
  return updated
}

export const gradeAndSaveComplexity = async (
  problemId: string,
  submissionId: string,
  input: { selectedTimeComplexity: string; selectedSpaceComplexity: string },
  userId = USER_ID,
) => {
  const [problem, existingSubmission] = await Promise.all([
    problemRepo.findByIdPublished(problemId),
    submissionRepo.findOne(problemId, submissionId, userId),
  ])

  if (!problem) throw new NotFoundError('Problem not found')
  if (!existingSubmission) throw new NotFoundError('Submission not found')

  const optimalTime = problem.optimalTimeComplexity || 'O(n)'
  const optimalSpace = problem.optimalSpaceComplexity || 'O(1)'

  const grade = gradeComplexity({
    selectedTime: input.selectedTimeComplexity,
    selectedSpace: input.selectedSpaceComplexity,
    optimalTime,
    optimalSpace,
    explanation: problem.complexityExplanation ?? undefined,
  })

  const alreadyGraded = existingSubmission.complexityCorrect !== undefined
  const checkedAt = new Date().toISOString()

  const updatedSubmission = await submissionRepo.updateComplexity(problemId, submissionId, {
    selectedTimeComplexity: grade.selectedTime,
    selectedSpaceComplexity: grade.selectedSpace,
    optimalTimeComplexity: grade.optimalTime,
    optimalSpaceComplexity: grade.optimalSpace,
    timeComplexityCorrect: grade.timeCorrect,
    spaceComplexityCorrect: grade.spaceCorrect,
    complexityCorrect: grade.bothCorrect,
  }, userId)

  const progressUpdate: Record<string, unknown> = {
    $set: {
      lastTimeComplexity: grade.selectedTime,
      lastSpaceComplexity: grade.selectedSpace,
      lastComplexityCorrect: grade.bothCorrect,
      lastComplexityCheckedAt: checkedAt,
    },
    $setOnInsert: {
      userId,
      problemId,
      solvedAt: '',
      attempts: 0,
      runCount: 0,
      reviewInterval: 1,
      recallCount: 0,
      recallSkipped: 0,
      type: (problem.type as 'coding' | 'mcq' | 'trick' | 'debug' | 'ui') ?? 'coding',
    },
  }

  if (!alreadyGraded) {
    progressUpdate.$inc = {
      complexityAttempts: 1,
      ...(grade.bothCorrect ? { complexityCorrectCount: 1 } : {}),
    }
  }

  await progressRepo.upsertProblemProgress(problemId, progressUpdate, undefined, userId)
  invalidateTelemetryDashboardCache(userId)
  const [doc, problems] = await Promise.all([
    progressRepo.findOrCreate(undefined, userId),
    progressRepo.findAllProblemProgress({}, userId),
  ])

  return {
    submission: updatedSubmission,
    grade,
    progress: serializeProgress(doc, problems),
  }
}

export const listSubmissions = async (problemId: string, userId = USER_ID) => {
  const [submissions, acceptedTimings] = await Promise.all([
    submissionRepo.findByProblem(problemId, userId),
    submissionRepo.findUserAcceptedTimings(problemId, undefined, userId),
  ])
  return {
    submissions,
    retentionComparison: buildSolveRetentionSummary(acceptedTimings),
  }
}

export const getSubmission = (problemId: string, submissionId: string, userId = USER_ID) =>
  submissionRepo.findOne(problemId, submissionId, userId)

const percentile = (sorted: number[], p: number): number | null => {
  if (sorted.length === 0) return null
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx] ?? null
}

export const getProblemDistribution = async (
  problemId: string,
): Promise<ProblemDistributionResult> => {
  const now = Date.now()
  const cached = distributionCache.get(problemId)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const agg = await submissionRepo.aggregateProblemDistribution(problemId)
  const totalAccepted = agg.totalAccepted

  // Bins for runtime histogram (in ms) — use null instead of Infinity for clean JSON serialization
  const runtimeBins: Array<{ label: string; min: number; max: number | null; count: number }> = [
    { label: '< 5 ms', min: 0, max: 5, count: 0 },
    { label: '5-15 ms', min: 5, max: 15, count: 0 },
    { label: '15-30 ms', min: 15, max: 30, count: 0 },
    { label: '30-60 ms', min: 30, max: 60, count: 0 },
    { label: '60-100 ms', min: 60, max: 100, count: 0 },
    { label: '100-200 ms', min: 100, max: 200, count: 0 },
    { label: '> 200 ms', min: 200, max: null, count: 0 },
  ]

  // Bins for memory histogram (in MB)
  const memoryBins: Array<{ label: string; min: number; max: number | null; count: number }> = [
    { label: '< 45 MB', min: 0, max: 45, count: 0 },
    { label: '45-48 MB', min: 45, max: 48, count: 0 },
    { label: '48-52 MB', min: 48, max: 52, count: 0 },
    { label: '52-56 MB', min: 52, max: 56, count: 0 },
    { label: '56-62 MB', min: 56, max: 62, count: 0 },
    { label: '> 62 MB', min: 62, max: null, count: 0 },
  ]

  // If no submissions exist, populate a representative baseline curve explicitly flagged as baseline
  if (totalAccepted === 0) {
    const defaultRuntimeWeights = [12, 28, 22, 14, 8, 4, 2]
    const defaultMemoryWeights = [8, 32, 26, 16, 7, 3]

    const baselineResult: ProblemDistributionResult = {
      problemId,
      totalAccepted: 0,
      isBaseline: true,
      summary: { bestRuntimeMs: null, p50RuntimeMs: null, p90RuntimeMs: null, bestMemoryMb: null },
      runtimeDistribution: runtimeBins.map((bin, i) => ({ ...bin, count: defaultRuntimeWeights[i] || 0 })),
      memoryDistribution: memoryBins.map((bin, i) => ({ ...bin, count: defaultMemoryWeights[i] || 0 })),
    }
    return baselineResult
  }

  for (const bucket of agg.runtimeBuckets) {
    const bin = bucket._id === 'overflow'
      ? runtimeBins[runtimeBins.length - 1]
      : runtimeBins.find((b) => b.min === bucket._id)
    if (bin) bin.count += bucket.count
  }

  for (const bucket of agg.memoryBuckets) {
    const bin = bucket._id === 'overflow'
      ? memoryBins[memoryBins.length - 1]
      : memoryBins.find((b) => b.min === bucket._id)
    if (bin) bin.count += bucket.count
  }

  const runtimes = agg.sortedRuntimes

  const result: ProblemDistributionResult = {
    problemId,
    totalAccepted,
    isBaseline: false,
    summary: {
      bestRuntimeMs: runtimes[0] ?? null,
      p50RuntimeMs: percentile(runtimes, 50),
      p90RuntimeMs: percentile(runtimes, 90),
      bestMemoryMb: agg.bestMemoryMb,
    },
    runtimeDistribution: runtimeBins,
    memoryDistribution: memoryBins,
  }

  if (distributionCache.size >= MAX_DISTRIBUTION_CACHE_ENTRIES) {
    const oldestKey = distributionCache.keys().next().value
    if (oldestKey !== undefined) distributionCache.delete(oldestKey)
  }
  distributionCache.set(problemId, { value: result, expiresAt: Date.now() + DISTRIBUTION_CACHE_TTL_MS })

  return result
}
