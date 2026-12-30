import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildSolveRetentionSummary } from '../utils/solveTiming'

describe('Solve Time Retention Comparison (buildSolveRetentionSummary)', () => {
  it('returns no-data when there are no timed accepted submissions', () => {
    const empty = buildSolveRetentionSummary([])
    assert.equal(empty.status, 'no-data')
    assert.equal(empty.totalAcceptedCount, 0)
    assert.equal(empty.timedAcceptedCount, 0)
    assert.equal(empty.firstSolveMs, null)
    assert.equal(empty.latestSolveMs, null)
    assert.deepEqual(empty.history, [])

    const untimed = buildSolveRetentionSummary([
      { submissionId: 's1', submittedAt: '2026-12-20T10:00:00.000Z', solveDurationMs: null },
      { submissionId: 's2', submittedAt: '2026-12-21T10:00:00.000Z', solveDurationMs: 0 },
    ])
    assert.equal(untimed.status, 'no-data')
    assert.equal(untimed.totalAcceptedCount, 2)
    assert.equal(untimed.timedAcceptedCount, 0)
  })

  it('records baseline on the first timed accepted submission', () => {
    const summary = buildSolveRetentionSummary([
      {
        submissionId: 's1',
        submittedAt: '2026-12-20T10:00:00.000Z',
        solveDurationMs: 240_000,
      },
    ])

    assert.equal(summary.status, 'baseline')
    assert.equal(summary.timedAcceptedCount, 1)
    assert.equal(summary.firstSolveMs, 240_000)
    assert.equal(summary.previousSolveMs, null)
    assert.equal(summary.latestSolveMs, 240_000)
    assert.equal(summary.bestSolveMs, 240_000)
    assert.equal(summary.averageSolveMs, 240_000)
    assert.equal(summary.deltaFromPreviousMs, null)
    assert.equal(summary.isLatestPersonalBest, true)
    assert.equal(summary.history.length, 1)
    assert.equal(summary.history[0]?.attemptNumber, 1)
    assert.equal(summary.history[0]?.isPersonalBest, true)
  })

  it('detects strong retention when revisit is faster than previous solve', () => {
    // Deliberately pass out-of-order to verify chronological sorting
    const summary = buildSolveRetentionSummary([
      {
        submissionId: 's2',
        submittedAt: '2026-12-25T10:00:00.000Z',
        solveDurationMs: 120_000,
        isRecall: true,
      },
      {
        submissionId: 's1',
        submittedAt: '2026-12-20T10:00:00.000Z',
        solveDurationMs: 240_000,
      },
    ])

    assert.equal(summary.status, 'strong')
    assert.equal(summary.timedAcceptedCount, 2)
    assert.equal(summary.firstSolveMs, 240_000)
    assert.equal(summary.previousSolveMs, 240_000)
    assert.equal(summary.latestSolveMs, 120_000)
    assert.equal(summary.bestSolveMs, 120_000)
    assert.equal(summary.averageSolveMs, 180_000)
    assert.equal(summary.deltaFromPreviousMs, -120_000)
    assert.equal(summary.deltaFromPreviousPct, -50)
    assert.equal(summary.deltaFromFirstMs, -120_000)
    assert.equal(summary.deltaFromFirstPct, -50)
    assert.equal(summary.isLatestPersonalBest, true)
    assert.equal(summary.history[1]?.isRecall, true)
  })

  it('detects strong retention when revisit matches pace within +15%', () => {
    const summary = buildSolveRetentionSummary([
      { submissionId: 's1', submittedAt: '2026-12-20T10:00:00.000Z', solveDurationMs: 100_000 },
      { submissionId: 's2', submittedAt: '2026-12-25T10:00:00.000Z', solveDurationMs: 112_000 },
    ])

    assert.equal(summary.status, 'strong')
    assert.equal(summary.deltaFromPreviousPct, 12)
    assert.equal(summary.isLatestPersonalBest, false)
  })

  it('detects steady retention when revisit is 15% to 35% slower', () => {
    const summary = buildSolveRetentionSummary([
      { submissionId: 's1', submittedAt: '2026-12-20T10:00:00.000Z', solveDurationMs: 100_000 },
      { submissionId: 's2', submittedAt: '2026-12-25T10:00:00.000Z', solveDurationMs: 125_000 },
    ])

    assert.equal(summary.status, 'steady')
    assert.equal(summary.deltaFromPreviousMs, 25_000)
    assert.equal(summary.deltaFromPreviousPct, 25)
  })

  it('detects fading retention when revisit is > 35% slower than previous solve', () => {
    const summary = buildSolveRetentionSummary([
      { submissionId: 's1', submittedAt: '2026-12-20T10:00:00.000Z', solveDurationMs: 180_000 },
      { submissionId: 's2', submittedAt: '2026-12-23T10:00:00.000Z', solveDurationMs: 100_000 },
      { submissionId: 's3', submittedAt: '2026-12-29T10:00:00.000Z', solveDurationMs: 160_000 },
    ])

    assert.equal(summary.status, 'fading')
    assert.equal(summary.firstSolveMs, 180_000)
    assert.equal(summary.previousSolveMs, 100_000)
    assert.equal(summary.latestSolveMs, 160_000)
    assert.equal(summary.bestSolveMs, 100_000)
    assert.equal(summary.deltaFromPreviousMs, 60_000)
    assert.equal(summary.deltaFromPreviousPct, 60)
    assert.equal(summary.deltaFromFirstMs, -20_000)
    assert.equal(summary.isLatestPersonalBest, false)
    assert.equal(summary.history.length, 3)
    assert.equal(summary.history[1]?.isPersonalBest, true)
    assert.equal(summary.history[2]?.isPersonalBest, false)
  })
})
