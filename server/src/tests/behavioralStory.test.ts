import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import {
  CreateBehavioralStorySchema,
  PracticeBehavioralStorySchema,
  UpdateBehavioralStorySchema,
} from '../types/schemas/behavioralStorySchemas'
import {
  BEHAVIORAL_THEMES,
  buildVaultSummary,
  computeBehavioralRecall,
  isStoryDue,
  resolveStoryPrompt,
  sortRecallQueue,
} from '../utils/behavioralRecall'
import { MAX_REVIEW_INTERVAL } from '../utils/review'

describe('BehavioralStory Zod Schemas', () => {
  test('CreateBehavioralStorySchema accepts valid STAR payload and deduplicates themes & companies', () => {
    const parsed = CreateBehavioralStorySchema.parse({
      title: '  Zero-downtime billing queue migration  ',
      situation: 'Legacy queue was dropping 0.4% of webhooks during traffic spikes.',
      task: 'Migrate to an idempotent worker pipeline without halting billing.',
      action: 'Designed dual-write shadow consumer, added DLQ replay, and rolled out in 3 phases.',
      result: 'Zero dropped webhooks across 6 months and cut retry lag by 70%.',
      metrics: '0 dropped events, -70% retry lag',
      themes: ['Ownership', 'Trade-off', 'Ownership'],
      companies: ['Amazon', 'amazon', 'Google'],
    })

    assert.equal(parsed.title, 'Zero-downtime billing queue migration')
    assert.deepEqual(parsed.themes, ['Ownership', 'Trade-off'])
    assert.deepEqual(parsed.companies, ['Amazon', 'Google'])
    assert.equal(parsed.prompt, '')
  })

  test('CreateBehavioralStorySchema rejects invalid themes, empty STAR fields, and unknown keys', () => {
    const badTheme = CreateBehavioralStorySchema.safeParse({
      title: 'Story title',
      situation: 'S',
      task: 'T',
      action: 'A',
      result: 'R',
      themes: ['InvalidTheme'],
    })
    assert.equal(badTheme.success, false)

    const emptyThemes = CreateBehavioralStorySchema.safeParse({
      title: 'Story title',
      situation: 'S',
      task: 'T',
      action: 'A',
      result: 'R',
      themes: [],
    })
    assert.equal(emptyThemes.success, false)

    const missingAction = CreateBehavioralStorySchema.safeParse({
      title: 'Story title',
      situation: 'S',
      task: 'T',
      action: '   ',
      result: 'R',
      themes: ['Failure'],
    })
    assert.equal(missingAction.success, false)

    const unknownField = CreateBehavioralStorySchema.safeParse({
      title: 'Story title',
      situation: 'S',
      task: 'T',
      action: 'A',
      result: 'R',
      themes: ['Conflict'],
      extraField: true,
    })
    assert.equal(unknownField.success, false)
  })

  test('UpdateBehavioralStorySchema requires at least one valid field and enforces strict keys', () => {
    assert.equal(UpdateBehavioralStorySchema.safeParse({}).success, false)
    assert.equal(
      UpdateBehavioralStorySchema.safeParse({ unsupported: 'x' }).success,
      false,
    )
    const valid = UpdateBehavioralStorySchema.safeParse({
      metrics: 'p99 latency -40%',
      themes: ['Mentorship'],
    })
    assert.equal(valid.success, true)
  })

  test('PracticeBehavioralStorySchema validates recall outcome and optional duration', () => {
    assert.equal(
      PracticeBehavioralStorySchema.safeParse({ outcome: 'good', durationSeconds: 95 }).success,
      true,
    )
    assert.equal(
      PracticeBehavioralStorySchema.safeParse({ outcome: 'perfect' }).success,
      false,
    )
    assert.equal(
      PracticeBehavioralStorySchema.safeParse({ outcome: 'easy', durationSeconds: -5 }).success,
      false,
    )
  })
})

describe('Behavioral Spaced Recall Logic', () => {
  test('computeBehavioralRecall calculates intervals for again, good, and easy and caps at MAX_REVIEW_INTERVAL', () => {
    const today = '2027-01-03'

    const goodFrom1 = computeBehavioralRecall(1, 'good', today)
    assert.equal(goodFrom1.reviewInterval, 2)
    assert.equal(goodFrom1.lastPracticedAt, today)
    assert.equal(goodFrom1.nextReviewDue, '2027-01-05')

    const easyFrom1 = computeBehavioralRecall(1, 'easy', today)
    assert.equal(easyFrom1.reviewInterval, 3)
    assert.equal(easyFrom1.nextReviewDue, '2027-01-06')

    const againFrom16 = computeBehavioralRecall(16, 'again', today)
    assert.equal(againFrom16.reviewInterval, 1)
    assert.equal(againFrom16.nextReviewDue, '2027-01-04')

    const capped = computeBehavioralRecall(40, 'easy', today)
    assert.equal(capped.reviewInterval, MAX_REVIEW_INTERVAL)
  })

  test('sortRecallQueue puts due stories first (oldest due, then fewest practices)', () => {
    const today = '2027-01-03'
    const stories = [
      { storyId: 's-future', nextReviewDue: '2027-01-10', practiceCount: 0, lastPracticedAt: null },
      { storyId: 's-due-practiced', nextReviewDue: '2027-01-03', practiceCount: 3, lastPracticedAt: '2027-01-01' },
      { storyId: 's-overdue', nextReviewDue: '2027-01-01', practiceCount: 2, lastPracticedAt: '2026-12-30' },
      { storyId: 's-due-new', nextReviewDue: '2027-01-03', practiceCount: 0, lastPracticedAt: null },
    ]

    const sorted = sortRecallQueue(stories, today)
    assert.deepEqual(
      sorted.map((s) => s.storyId),
      ['s-overdue', 's-due-new', 's-due-practiced', 's-future'],
    )
    assert.equal(isStoryDue('2027-01-01', today), true)
    assert.equal(isStoryDue('2027-01-03', today), true)
    assert.equal(isStoryDue('2027-01-04', today), false)
  })

  test('resolveStoryPrompt prefers custom prompt and falls back deterministically by theme', () => {
    const custom = resolveStoryPrompt({
      storyId: 'story_1',
      prompt: 'Tell me about a time you led an incident postmortem.',
      themes: ['Failure'],
    })
    assert.equal(custom, 'Tell me about a time you led an incident postmortem.')

    const fallback = resolveStoryPrompt({
      storyId: 'story_2',
      prompt: '   ',
      themes: ['Conflict'],
    })
    assert.ok(fallback.length > 20)
  })

  test('buildVaultSummary aggregates counts, due stories, and theme coverage', () => {
    const today = '2027-01-03'
    const summary = buildVaultSummary(
      [
        { themes: ['Conflict', 'Ownership'], nextReviewDue: '2027-01-02', practiceCount: 2 },
        { themes: ['Ambiguity'], nextReviewDue: '2027-01-03', practiceCount: 0 },
        { themes: ['Failure', 'Trade-off'], nextReviewDue: '2027-01-09', practiceCount: 4 },
      ],
      today,
    )

    assert.equal(summary.totalStories, 3)
    assert.equal(summary.dueCount, 2)
    assert.equal(summary.practicedStories, 2)
    assert.equal(summary.totalPractices, 6)
    assert.equal(summary.coveredThemesCount, 5)
    assert.equal(summary.themeCounts.Conflict, 1)
    assert.equal(summary.themeCounts.Mentorship, 0)
    assert.equal(Object.keys(summary.themeCounts).length, BEHAVIORAL_THEMES.length)
  })
})

describe('BehavioralStory API Route Integration', () => {
  test('mounts /api/behavioral-stories and enforces Zod and query validation', async (t) => {
    const express = (await import('express')).default
    const behavioralStoriesRouter = (await import('../routes/behavioralStories')).default
    const { errorHandler } = await import('../middleware/errorHandler')

    const testApp = express()
    testApp.use(express.json())
    testApp.use('/api/behavioral-stories', behavioralStoriesRouter)
    testApp.use(errorHandler)

    const server = testApp.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())

    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    const invalidCreate = await fetch(`${base}/api/behavioral-stories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hi', themes: [] }),
    })
    assert.equal(invalidCreate.status, 400)

    const invalidPatch = await fetch(`${base}/api/behavioral-stories/story_123`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    assert.equal(invalidPatch.status, 400)

    const invalidPractice = await fetch(`${base}/api/behavioral-stories/story_123/practice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outcome: 'invalid' }),
    })
    assert.equal(invalidPractice.status, 400)

    const invalidThemeQuery = await fetch(`${base}/api/behavioral-stories?theme=UnknownTheme`)
    assert.equal(invalidThemeQuery.status, 400)

    const invalidRecallTheme = await fetch(
      `${base}/api/behavioral-stories/recall-queue?theme=NotATheme`,
    )
    assert.equal(invalidRecallTheme.status, 400)
  })
})
