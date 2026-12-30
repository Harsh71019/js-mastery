import { CodingSession } from '../models/CodingSession'
import { USER_ID } from '../constants'
import type { UpsertCodingSessionInput } from '../types/schemas/telemetrySchemas'

export const upsertSession = (sessionId: string, data: UpsertCodingSessionInput) => {
  const sanitized = {
    userId: USER_ID,
    sessionId,
    problemId: data.problemId,
    ...(data.problemTitle !== undefined ? { problemTitle: data.problemTitle } : {}),
    ...(data.category !== undefined ? { category: data.category } : {}),
    ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
    ...(data.patternTag !== undefined ? { patternTag: data.patternTag } : {}),
    mode: data.mode ?? 'practice',
    startedAt: data.startedAt,
    endedAt: data.endedAt,
    activeDurationMs: Math.round(data.activeDurationMs),
    totalDurationMs: Math.round(data.totalDurationMs),
    ...(typeof data.firstKeystrokeMs === 'number' ? { firstKeystrokeMs: Math.round(data.firstKeystrokeMs) } : {}),
    ...(typeof data.timeToFirstRunMs === 'number' ? { timeToFirstRunMs: Math.round(data.timeToFirstRunMs) } : {}),
    ...(typeof data.timeToFirstPassMs === 'number' ? { timeToFirstPassMs: Math.round(data.timeToFirstPassMs) } : {}),
    keystrokeCount: data.keystrokeCount,
    pasteCount: data.pasteCount,
    pasteCharsTotal: data.pasteCharsTotal,
    resetCount: data.resetCount,
    formatCount: data.formatCount,
    copyCount: data.copyCount,
    finalCodeLines: data.finalCodeLines,
    finalCodeChars: data.finalCodeChars,
    peakCodeChars: data.peakCodeChars,
    viewedThinking: data.viewedThinking,
    thinkingTimeMs: Math.round(data.thinkingTimeMs),
    viewedSimulation: data.viewedSimulation,
    simulationTimeMs: Math.round(data.simulationTimeMs),
    viewedSolution: data.viewedSolution,
    solutionTimeMs: Math.round(data.solutionTimeMs),
    viewedSolutionBeforeSolve: data.viewedSolutionBeforeSolve,
    openedSkeletonHint: data.openedSkeletonHint,
    openedMentorCount: data.openedMentorCount,
    openedNotes: data.openedNotes,
    customTestCasesAdded: data.customTestCasesAdded,
    tabSwitchCount: data.tabSwitchCount,
    runCount: data.runCount,
    submitCount: data.submitCount,
    runsPassedCount: data.runsPassedCount,
    runsFailedCount: data.runsFailedCount,
    verdicts: data.verdicts,
    errorTypes: data.errorTypes,
    ...(typeof data.bestRuntimeMs === 'number' ? { bestRuntimeMs: +data.bestRuntimeMs.toFixed(2) } : {}),
    ...(typeof data.bestMemoryMb === 'number' ? { bestMemoryMb: +data.bestMemoryMb.toFixed(2) } : {}),
    solved: data.solved,
    solvedIndependently: data.solvedIndependently,
    isFinal: data.isFinal,
    ...(data.confidence !== undefined ? { confidence: data.confidence } : {}),
    ...(data.perceivedDifficulty !== undefined ? { perceivedDifficulty: data.perceivedDifficulty } : {}),
    ...(data.approach !== undefined ? { approach: data.approach } : {}),
  }

  return CodingSession.findOneAndUpdate(
    { userId: USER_ID, sessionId },
    { $set: sanitized },
    { upsert: true, new: true, projection: { _id: 0, __v: 0 } },
  ).lean()
}

export const findAllSessions = (limit = 500) =>
  CodingSession.find({ userId: USER_ID }, { _id: 0, __v: 0 })
    .sort({ startedAt: -1 })
    .limit(limit)
    .lean()

export const findSessionsByProblem = (problemId: string, limit = 50) =>
  CodingSession.find({ userId: USER_ID, problemId }, { _id: 0, __v: 0 })
    .sort({ startedAt: -1 })
    .limit(limit)
    .lean()

export const findSessionsByIds = (sessionIds: readonly string[]) =>
  sessionIds.length === 0
    ? Promise.resolve([])
    : CodingSession.find({ userId: USER_ID, sessionId: { $in: [...sessionIds] } }, { _id: 0, __v: 0 }).lean()
