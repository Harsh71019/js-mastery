import { CodingSession } from '../models/CodingSession'
import { USER_ID } from '../constants'
import type { UpsertCodingSessionInput } from '../types/schemas/telemetrySchemas'
import type { IndependenceAssessment } from '../utils/independenceRule'
import { AGGREGATION_MAX_TIME_MS, withMaxTime } from '../utils/requestContext'

export const findSessionById = (sessionId: string, signal?: AbortSignal, userId = USER_ID) =>
  withMaxTime(
    CodingSession.findOne({ userId, sessionId }, { _id: 0, __v: 0 }),
    undefined,
    signal,
  ).lean()

export const upsertSession = (
  sessionId: string,
  data: UpsertCodingSessionInput,
  userId = USER_ID,
  independenceAssessment?: IndependenceAssessment,
) => {
  const sanitized = {
    userId,
    sessionId,
    problemId: data.problemId,
    ...(data.problemTitle !== undefined ? { problemTitle: data.problemTitle } : {}),
    ...(data.category !== undefined ? { category: data.category } : {}),
    ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
    ...(data.patternTag !== undefined ? { patternTag: data.patternTag } : {}),
    problemType: data.problemType ?? 'coding',
    mode: data.mode ?? 'practice',
    executionAuthority: data.executionAuthority ?? 'unknown',
    declaredNoOutsideHelp:
      typeof data.declaredNoOutsideHelp === 'boolean' ? data.declaredNoOutsideHelp : null,
    ...(typeof data.qualifyingVerdict === 'string'
      ? { qualifyingVerdict: data.qualifyingVerdict }
      : {}),
    ...(typeof data.clientRevision === 'number' ? { clientRevision: data.clientRevision } : {}),
    startedAt: data.startedAt,
    endedAt: data.endedAt,
    activeDurationMs: Math.round(data.activeDurationMs),
    totalDurationMs: Math.round(data.totalDurationMs),
    ...(typeof data.firstKeystrokeMs === 'number' ? { firstKeystrokeMs: Math.round(data.firstKeystrokeMs) } : {}),
    ...(typeof data.timeToFirstRunMs === 'number' ? { timeToFirstRunMs: Math.round(data.timeToFirstRunMs) } : {}),
    ...(typeof data.timeToFirstPassMs === 'number' ? { timeToFirstPassMs: Math.round(data.timeToFirstPassMs) } : {}),
    keystrokeCount: data.keystrokeCount,
    charsTyped: data.charsTyped,
    charsDeleted: data.charsDeleted,
    undoCount: data.undoCount,
    pasteCount: data.pasteCount,
    pasteCharsTotal: data.pasteCharsTotal,
    resetCount: data.resetCount,
    formatCount: data.formatCount,
    copyCount: data.copyCount,
    finalCodeLines: data.finalCodeLines,
    finalCodeChars: data.finalCodeChars,
    peakCodeChars: data.peakCodeChars,
    longestPauseMs: Math.round(data.longestPauseMs),
    stallCount: data.stallCount,
    viewedThinking: data.viewedThinking,
    thinkingTimeMs: Math.round(data.thinkingTimeMs),
    viewedSimulation: data.viewedSimulation,
    simulationTimeMs: Math.round(data.simulationTimeMs),
    viewedSolution: data.viewedSolution,
    solutionTimeMs: Math.round(data.solutionTimeMs),
    viewedSolutionBeforeSolve: data.viewedSolutionBeforeSolve,
    ...(typeof data.firstHintAtMs === 'number' ? { firstHintAtMs: Math.round(data.firstHintAtMs) } : {}),
    ...(typeof data.solutionPeekAtMs === 'number' ? { solutionPeekAtMs: Math.round(data.solutionPeekAtMs) } : {}),
    openedSkeletonHint: data.openedSkeletonHint,
    ...(typeof data.openedSkeletonHintBeforeSolve === 'boolean'
      ? { openedSkeletonHintBeforeSolve: data.openedSkeletonHintBeforeSolve }
      : {}),
    openedMentorCount: data.openedMentorCount,
    ...(typeof data.openedMentorBeforeSolve === 'boolean'
      ? { openedMentorBeforeSolve: data.openedMentorBeforeSolve }
      : {}),
    ...(typeof data.viewedThinkingBeforeSolve === 'boolean'
      ? { viewedThinkingBeforeSolve: data.viewedThinkingBeforeSolve }
      : {}),
    ...(typeof data.viewedSimulationBeforeSolve === 'boolean'
      ? { viewedSimulationBeforeSolve: data.viewedSimulationBeforeSolve }
      : {}),
    openedNotes: data.openedNotes,
    ...(typeof data.openedNotesBeforeSolve === 'boolean'
      ? { openedNotesBeforeSolve: data.openedNotesBeforeSolve }
      : {}),
    customTestCasesAdded: data.customTestCasesAdded,
    tabSwitchCount: data.tabSwitchCount,
    runCount: data.runCount,
    submitCount: data.submitCount,
    runsPassedCount: data.runsPassedCount,
    runsFailedCount: data.runsFailedCount,
    verdicts: data.verdicts,
    errorTypes: data.errorTypes,
    runPassCurve: data.runPassCurve,
    errorRecoveryMsList: data.errorRecoveryMsList.map((v) => Math.round(v)),
    jsIdioms: data.jsIdioms,
    ...(typeof data.bestRuntimeMs === 'number' ? { bestRuntimeMs: +data.bestRuntimeMs.toFixed(2) } : {}),
    ...(typeof data.bestMemoryMb === 'number' ? { bestMemoryMb: +data.bestMemoryMb.toFixed(2) } : {}),
    solved: data.solved,
    solvedIndependently: data.solvedIndependently,
    ...(independenceAssessment
      ? {
          independenceRuleVersion: independenceAssessment.ruleVersion,
          independenceAssessment,
        }
      : {}),
    isFinal: data.isFinal,
    ...(data.confidence !== undefined ? { confidence: data.confidence } : {}),
    ...(data.perceivedDifficulty !== undefined ? { perceivedDifficulty: data.perceivedDifficulty } : {}),
    ...(data.approach !== undefined ? { approach: data.approach } : {}),
    ...(data.selectedTimeComplexity !== undefined ? { selectedTimeComplexity: data.selectedTimeComplexity } : {}),
    ...(data.selectedSpaceComplexity !== undefined ? { selectedSpaceComplexity: data.selectedSpaceComplexity } : {}),
    ...(data.timeComplexityCorrect !== undefined ? { timeComplexityCorrect: data.timeComplexityCorrect } : {}),
    ...(data.spaceComplexityCorrect !== undefined ? { spaceComplexityCorrect: data.spaceComplexityCorrect } : {}),
    ...(data.complexityCorrect !== undefined ? { complexityCorrect: data.complexityCorrect } : {}),
    followUpUnlocked: data.followUpUnlocked,
    followUpAttempts: data.followUpAttempts,
    followUpPassedCount: data.followUpPassedCount,
    followUpSolved: data.followUpSolved,
  }

  const filter =
    typeof data.clientRevision === 'number'
      ? {
          userId,
          sessionId,
          $or: [
            { clientRevision: { $exists: false } },
            { clientRevision: null },
            { clientRevision: { $lte: data.clientRevision } },
          ],
        }
      : { userId, sessionId }

  return withMaxTime(
    CodingSession.findOneAndUpdate(
      filter,
      { $set: sanitized },
      { upsert: true, new: true, projection: { _id: 0, __v: 0 } },
    ),
  )
    .lean()
    .catch((err: unknown) => {
      // Duplicate key error means an existing document has a strictly newer clientRevision.
      if (
        typeof data.clientRevision === 'number' &&
        err &&
        typeof err === 'object' &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        return findSessionById(sessionId, undefined, userId)
      }
      throw err
    })
}

export const findAllSessions = (limit = 500, signal?: AbortSignal, userId = USER_ID) =>
  withMaxTime(
    CodingSession.find({ userId }, { _id: 0, __v: 0 })
      .sort({ startedAt: -1 })
      .limit(limit),
    AGGREGATION_MAX_TIME_MS,
    signal,
  ).lean()

export const findSessionsByProblem = (problemId: string, limit = 50, signal?: AbortSignal, userId = USER_ID) =>
  withMaxTime(
    CodingSession.find({ userId, problemId }, { _id: 0, __v: 0 })
      .sort({ startedAt: -1 })
      .limit(limit),
    undefined,
    signal,
  ).lean()

export const findSessionsByIds = (sessionIds: readonly string[], signal?: AbortSignal, userId = USER_ID) =>
  sessionIds.length === 0
    ? Promise.resolve([])
    : withMaxTime(
        CodingSession.find({ userId, sessionId: { $in: [...sessionIds] } }, { _id: 0, __v: 0 }),
        undefined,
        signal,
      ).lean()
