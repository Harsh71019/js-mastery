import { USER_ID } from '../constants'
import * as problemRepo from '../repositories/problemRepository'
import * as progressRepo from '../repositories/progressRepository'
import * as submissionRepo from '../repositories/submissionRepository'
import { practiceDate } from '../utils/daily'
import {
  buildFlashDrillDeck,
  buildPatternRoadmap,
  PATTERN_ROADMAP_NODES,
  type FlashDrillCard,
  type PatternNodeId,
  type PatternRoadmapResponse,
  type RoadmapProblemInput,
} from '../utils/patternRoadmap'

const VALID_PATTERN_IDS = new Set<string>(PATTERN_ROADMAP_NODES.map((n) => n.id))

export const isValidPatternNodeId = (value: string): value is PatternNodeId =>
  VALID_PATTERN_IDS.has(value)

export const getPatternRoadmap = async (userId = USER_ID): Promise<PatternRoadmapResponse> => {
  const now = new Date()
  const today = practiceDate(now)

  const [problems, progressList] = await Promise.all([
    problemRepo.findPublishedCodingForRoadmap(),
    progressRepo.findAllProblemProgress({}, userId),
  ])

  const solvedIds = progressList
    .filter((entry) => Boolean(entry.solvedAt))
    .map((entry) => entry.problemId)

  const telemetryRows =
    solvedIds.length > 0
      ? await submissionRepo.summarizeSolvedTelemetry(solvedIds, userId)
      : []

  return buildPatternRoadmap(
    problems as unknown as RoadmapProblemInput[],
    progressList,
    telemetryRows,
    now,
    today,
  )
}

export const getPatternFlashDrill = async (opts: {
  count?: number
  patternId?: PatternNodeId
}): Promise<{
  cards: FlashDrillCard[]
  totalAvailable: number
  patternId: PatternNodeId | null
  timerSeconds: number
}> => {
  const problems = await problemRepo.findPublishedCodingForFlashDrill()
  const cards = buildFlashDrillDeck(problems as unknown as RoadmapProblemInput[], {
    count: opts.count ?? 8,
    patternId: opts.patternId,
  })

  return {
    cards,
    totalAvailable: cards.length,
    patternId: opts.patternId ?? null,
    timerSeconds: 60,
  }
}
