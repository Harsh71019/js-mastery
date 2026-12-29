import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeMemoryStability,
  computeRetrievability,
  evaluateRetentionCandidate,
  rankRetentionQueue,
  summarizeMemoryHealth,
  type RetentionCandidateInput,
} from '../utils/retention'

const NOW = new Date('2026-06-15T12:00:00.000Z')
const TODAY = '2026-06-15'

const daysAgoIso = (days: number): string =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString()

describe('Scientific Retention Algorithm (FSRS Power-Law + Desirable Difficulty)', () => {
  test('computeRetrievability obeys FSRS power-law curve (R(0,S)=1, R(S,S)=0.90, monotonic decay)', () => {
    assert.strictEqual(computeRetrievability(0, 5), 1)
    assert.ok(Math.abs(computeRetrievability(5, 5) - 0.9) < 1e-9)
    assert.ok(computeRetrievability(15, 5) < computeRetrievability(5, 5))
    assert.ok(computeRetrievability(60, 5) < computeRetrievability(15, 5))
    assert.ok(computeRetrievability(60, 5) > 0)
  })

  test('computeMemoryStability increases with active recalls and decreases with hints, solution views, or shaky confidence', () => {
    const baseline: RetentionCandidateInput = {
      id: 'p1',
      title: 'Two Sum',
      category: 'arrays',
      difficulty: 'Medium',
      solvedAt: daysAgoIso(3),
      reviewInterval: 4,
      attempts: 1,
      recallCount: 0,
    }

    const recalled: RetentionCandidateInput = {
      ...baseline,
      recallCount: 3,
    }

    const fragile: RetentionCandidateInput = {
      ...baseline,
      attempts: 5,
      telemetry: {
        confidence: 'shaky',
        viewedSolution: true,
      },
    }

    const baseStability = computeMemoryStability(baseline)
    const recalledStability = computeMemoryStability(recalled)
    const fragileStability = computeMemoryStability(fragile)

    assert.ok(recalledStability > baseStability, 'Active recalls should increase memory stability')
    assert.ok(fragileStability < baseStability, 'High attempts + shaky confidence + solution view should reduce stability')
  })

  test('prioritizes problems in the desirable difficulty window over freshly solved problems', () => {
    const fresh = evaluateRetentionCandidate(
      {
        id: 'fresh-1',
        title: 'Fresh Problem',
        category: 'arrays',
        difficulty: 'Easy',
        solvedAt: daysAgoIso(0.05), // ~1.2 hours ago
        reviewInterval: 2,
        attempts: 1,
      },
      NOW,
      TODAY,
    )

    const optimal = evaluateRetentionCandidate(
      {
        id: 'optimal-1',
        title: 'Optimal Window Problem',
        category: 'sliding-window',
        difficulty: 'Medium',
        solvedAt: daysAgoIso(8),
        reviewInterval: 2,
        nextReviewDue: '2026-06-12',
        attempts: 2,
      },
      NOW,
      TODAY,
    )

    assert.strictEqual(fresh.memoryState, 'fresh')
    assert.strictEqual(optimal.memoryState, 'optimal-window')
    assert.ok(optimal.retentionPriority > fresh.retentionPriority)
    assert.strictEqual(optimal.recommendedMode, 'recall')
  })

  test('rankRetentionQueue interleaves categories when priorities are close', () => {
    const candidates = [
      evaluateRetentionCandidate(
        {
          id: 'a1',
          title: 'Array 1',
          category: 'arrays',
          difficulty: 'Medium',
          solvedAt: daysAgoIso(10),
          reviewInterval: 2,
          nextReviewDue: '2026-06-10',
        },
        NOW,
        TODAY,
      ),
      evaluateRetentionCandidate(
        {
          id: 'a2',
          title: 'Array 2',
          category: 'arrays',
          difficulty: 'Medium',
          solvedAt: daysAgoIso(9.8),
          reviewInterval: 2,
          nextReviewDue: '2026-06-10',
        },
        NOW,
        TODAY,
      ),
      evaluateRetentionCandidate(
        {
          id: 't1',
          title: 'Tree 1',
          category: 'trees',
          difficulty: 'Medium',
          solvedAt: daysAgoIso(9.5),
          reviewInterval: 2,
          nextReviewDue: '2026-06-10',
        },
        NOW,
        TODAY,
      ),
    ]

    const ranked = rankRetentionQueue(candidates, 3)
    assert.strictEqual(ranked.length, 3)
    assert.strictEqual(ranked[0]!.id, 'a1')
    assert.strictEqual(ranked[1]!.id, 't1', 'Second slot should interleave a different category when priorities are close')
  })

  test('summarizeMemoryHealth computes average retrievability and state counts accurately', () => {
    const items = [
      evaluateRetentionCandidate(
        { id: 'c1', title: 'Old Hard', category: 'dp', difficulty: 'Hard', solvedAt: daysAgoIso(45), reviewInterval: 1 },
        NOW,
        TODAY,
      ),
      evaluateRetentionCandidate(
        { id: 'f1', title: 'Just Solved', category: 'arrays', difficulty: 'Easy', solvedAt: daysAgoIso(0.02), reviewInterval: 2 },
        NOW,
        TODAY,
      ),
    ]

    const summary = summarizeMemoryHealth(items)
    assert.strictEqual(summary.memoryHealth.critical, 1)
    assert.strictEqual(summary.memoryHealth.fresh, 1)
    assert.strictEqual(summary.memoryHealth.optimalWindow, 0)
    assert.strictEqual(summary.memoryHealth.fading, 0)
    assert.ok(summary.averageRetrievability > 0 && summary.averageRetrievability <= 100)

    const empty = summarizeMemoryHealth([])
    assert.strictEqual(empty.averageRetrievability, 0)
    assert.deepStrictEqual(empty.memoryHealth, { critical: 0, optimalWindow: 0, fading: 0, fresh: 0 })
  })
})
