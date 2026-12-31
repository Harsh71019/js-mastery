import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import {
  CreateTargetStudyPlanSchema,
  RebalanceTargetStudyPlanSchema,
  UpdateTargetStudyPlanSchema,
} from '../types/schemas/targetStudyPlanSchemas'
import {
  buildDefaultPlanTitle,
  computeDailyTargetMinutes,
  generateDayByDaySchedule,
  hydrateTargetStudyPlan,
  rebalanceSchedule,
  resolveTargetDate,
  scoreCandidateForTrack,
  type ProgressSnapshotEntry,
  type StudyPlanCandidate,
  type WeakTopicSeed,
} from '../utils/targetStudyPlan'
import type { EvaluatedRetentionItem } from '../utils/retention'
import type { ITargetStudyPlan } from '../models/TargetStudyPlan'

const sampleCandidates: StudyPlanCandidate[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    type: 'coding',
    category: 'arrays',
    difficulty: 'Easy',
    patternTag: 'Hash Map',
    collectionId: 'blind75',
    companies: ['google', 'amazon'],
    estimatedMinutes: 15,
  },
  {
    id: 'valid-anagram',
    title: 'Valid Anagram',
    type: 'coding',
    category: 'strings',
    difficulty: 'Easy',
    patternTag: 'Frequency Map',
    collectionId: 'blind75',
    companies: ['meta', 'google'],
    estimatedMinutes: 15,
  },
  {
    id: 'binary-tree-level-order',
    title: 'Binary Tree Level Order Traversal',
    type: 'coding',
    category: 'trees',
    difficulty: 'Medium',
    patternTag: 'BFS',
    collectionId: 'faang-grind',
    companies: ['amazon', 'meta'],
    estimatedMinutes: 25,
  },
  {
    id: 'course-schedule',
    title: 'Course Schedule',
    type: 'coding',
    category: 'graphs',
    difficulty: 'Medium',
    patternTag: 'Topological Sort',
    collectionId: 'blind75',
    companies: ['google', 'uber'],
    estimatedMinutes: 30,
  },
  {
    id: 'word-ladder',
    title: 'Word Ladder',
    type: 'coding',
    category: 'graphs',
    difficulty: 'Hard',
    patternTag: 'BFS',
    collectionId: 'faang-grind',
    companies: ['google', 'amazon'],
    estimatedMinutes: 35,
  },
  {
    id: 'custom-debounce',
    title: 'Implement Debounce',
    type: 'coding',
    category: 'functions-and-closures',
    difficulty: 'Easy',
    patternTag: 'Closures',
    collectionId: 'js-pro-mastery',
    companies: ['meta', 'airbnb'],
    estimatedMinutes: 20,
  },
  {
    id: 'ui-tabs-widget',
    title: 'Accessible Tabs Component',
    type: 'ui',
    category: 'ui-components',
    difficulty: 'Medium',
    patternTag: 'DOM State',
    collectionId: 'js-pro-mastery',
    companies: ['meta', 'google'],
    estimatedMinutes: 25,
  },
  {
    id: 'array-map-polyfill',
    title: 'Array.prototype.map Polyfill',
    type: 'coding',
    category: 'polyfills',
    difficulty: 'Easy',
    patternTag: 'Prototypes',
    collectionId: 'js-pro-mastery',
    companies: ['airbnb'],
    estimatedMinutes: 15,
  },
  {
    id: 'trees-max-depth',
    title: 'Max Depth of Binary Tree',
    type: 'coding',
    category: 'trees',
    difficulty: 'Easy',
    patternTag: 'DFS',
    collectionId: 'blind75',
    companies: ['amazon'],
    estimatedMinutes: 15,
  },
  {
    id: 'dp-coin-change',
    title: 'Coin Change',
    type: 'coding',
    category: 'dp',
    difficulty: 'Medium',
    patternTag: 'Dynamic Programming',
    collectionId: 'blind75',
    companies: ['google', 'amazon'],
    estimatedMinutes: 30,
  },
]

const sampleRetentionQueue: EvaluatedRetentionItem[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    category: 'arrays',
    difficulty: 'Easy',
    patternTag: 'Hash Map',
    type: 'coding',
    estimatedMinutes: 15,
    solvedAt: '2026-12-01T10:00:00.000Z',
    lastPracticedAt: '2026-12-01T10:00:00.000Z',
    attempts: 2,
    reviewInterval: 7,
    recallCount: 1,
    stabilityDays: 10,
    daysSinceLastPractice: 30,
    retrievability: 62,
    retentionPriority: 88,
    memoryState: 'critical',
    optimalReviewInDays: 0,
    recommendedMode: 're-solve',
    factors: ['Overdue for recall'],
  },
]

describe('TargetStudyPlan Schemas', () => {
  test('validates CreateTargetStudyPlanSchema with presets and custom dates', () => {
    const presetOk = CreateTargetStudyPlanSchema.safeParse({
      presetWeeks: 8,
      hoursPerWeek: 12,
      track: 'swe',
      targetCompany: 'google',
    })
    assert.equal(presetOk.success, true)

    const customDateOk = CreateTargetStudyPlanSchema.safeParse({
      targetDate: '2027-03-01',
      hoursPerWeek: 10,
      track: 'frontend',
    })
    assert.equal(customDateOk.success, true)

    const missingTimeline = CreateTargetStudyPlanSchema.safeParse({
      hoursPerWeek: 10,
      track: 'fullstack',
    })
    assert.equal(missingTimeline.success, false)

    const invalidPreset = CreateTargetStudyPlanSchema.safeParse({
      presetWeeks: 6,
      hoursPerWeek: 10,
      track: 'swe',
    })
    assert.equal(invalidPreset.success, false)

    const invalidHours = CreateTargetStudyPlanSchema.safeParse({
      presetWeeks: 4,
      hoursPerWeek: 1,
      track: 'swe',
    })
    assert.equal(invalidHours.success, false)

    const invalidTrack = CreateTargetStudyPlanSchema.safeParse({
      presetWeeks: 4,
      hoursPerWeek: 10,
      track: 'devops',
    })
    assert.equal(invalidTrack.success, false)
  })

  test('validates UpdateTargetStudyPlanSchema and RebalanceTargetStudyPlanSchema', () => {
    assert.equal(
      UpdateTargetStudyPlanSchema.safeParse({ hoursPerWeek: 15, targetCompany: null }).success,
      true,
    )
    assert.equal(
      UpdateTargetStudyPlanSchema.safeParse({ unknownField: true }).success,
      false,
    )
    assert.equal(RebalanceTargetStudyPlanSchema.safeParse(undefined).success, true)
    assert.equal(RebalanceTargetStudyPlanSchema.safeParse({ reason: 'missed_days' }).success, true)
  })
})

describe('TargetStudyPlan Scheduling & Scoring', () => {
  test('resolves preset and custom target dates with bounds', () => {
    const preset4 = resolveTargetDate('2027-01-01', undefined, 4)
    assert.equal(preset4.totalDays, 28)
    assert.equal(preset4.targetDate, '2027-01-28')

    assert.throws(() => resolveTargetDate('2027-01-01', '2027-01-03', null))
    assert.throws(() => resolveTargetDate('2027-01-01', '2028-01-01', null))

    assert.equal(computeDailyTargetMinutes(14), 120)
    assert.equal(computeDailyTargetMinutes(2), 20)
    assert.equal(buildDefaultPlanTitle(56, 'swe', 'google'), 'FAANG in 8 Weeks — SWE · Google')
  })

  test('scores frontend UI/JS problems higher on frontend track and boosts target company', () => {
    const solved = new Set<string>()
    const uiProblem = sampleCandidates.find((c) => c.id === 'ui-tabs-widget')!
    const dpProblem = sampleCandidates.find((c) => c.id === 'dp-coin-change')!

    const feUiScore = scoreCandidateForTrack(uiProblem, 'frontend', null, solved)
    const feDpScore = scoreCandidateForTrack(dpProblem, 'frontend', null, solved)
    assert.ok(feUiScore > feDpScore, `Expected UI (${feUiScore}) > DP (${feDpScore}) on frontend`)

    const sweDpGoogle = scoreCandidateForTrack(dpProblem, 'swe', 'google', solved)
    const sweDpMeta = scoreCandidateForTrack(dpProblem, 'swe', 'meta', solved)
    assert.ok(sweDpGoogle > sweDpMeta, 'Expected company match to boost score')
  })

  test('generates day-by-day schedule blending new, retention, and weak-topic picks', () => {
    const weakSeeds: WeakTopicSeed[] = [
      {
        problemId: 'binary-tree-level-order',
        category: 'trees',
        reason: 'Weak topic reinforcement · trees',
      },
    ]

    const schedule = generateDayByDaySchedule({
      startDate: '2027-01-01',
      targetDate: '2027-01-07',
      hoursPerWeek: 10,
      track: 'swe',
      targetCompany: 'google',
      candidates: sampleCandidates,
      solvedIds: new Set(['two-sum']),
      retentionQueue: sampleRetentionQueue,
      weakTopicSeeds: weakSeeds,
    })

    assert.equal(schedule.length, 7)
    const firstDay = schedule[0]
    const lastDay = schedule[6]
    assert.ok(firstDay && lastDay)
    assert.equal(firstDay.date, '2027-01-01')
    assert.equal(lastDay.date, '2027-01-07')

    const day1Sources = new Set(firstDay.items.map((item) => item.source))
    assert.ok(day1Sources.has('retention'), 'Day 1 should include FSRS retention item')
    assert.ok(day1Sources.has('weak_topic'), 'Day 1 should include weak-topic item')
    assert.ok(day1Sources.has('new'), 'Day 1 should include high-yield new item')

    // No duplicate problemId on the same day
    for (const day of schedule) {
      const ids = day.items.map((i) => i.problemId)
      assert.equal(new Set(ids).size, ids.length, `Duplicate problem on ${day.date}`)
    }
  })
})

describe('TargetStudyPlan Hydration & Auto-Rebalancing', () => {
  test('hydrates live progress and detects missed days vs ahead-of-schedule', () => {
    const schedule = generateDayByDaySchedule({
      startDate: '2027-01-01',
      targetDate: '2027-01-07',
      hoursPerWeek: 10,
      track: 'swe',
      targetCompany: null,
      candidates: sampleCandidates,
      solvedIds: new Set(['two-sum']),
      retentionQueue: sampleRetentionQueue,
      weakTopicSeeds: [],
    })

    const basePlan: ITargetStudyPlan = {
      userId: 'default',
      planId: 'plan_test123',
      title: 'FAANG in 1 Week — SWE',
      status: 'active',
      config: {
        startDate: '2027-01-01',
        targetDate: '2027-01-07',
        presetWeeks: null,
        hoursPerWeek: 10,
        track: 'swe',
        targetCompany: null,
      },
      schedule,
      rebalanceHistory: [],
      lastRebalancedAt: null,
    }

    // On day 3 (2027-01-03) with nothing completed since start -> behind
    const behind = hydrateTargetStudyPlan(basePlan, new Map(), '2027-01-03')
    assert.equal(behind.rebalanceStatus.paceStatus, 'behind')
    assert.equal(behind.rebalanceStatus.needsRebalance, true)
    assert.ok(behind.rebalanceStatus.missedDaysCount >= 1)
    assert.ok(behind.rebalanceStatus.missedItemsCount >= 1)

    // Rebalance carries missed items forward and clears past uncompleted items
    const rebalanced = rebalanceSchedule({
      plan: behind,
      today: '2027-01-03',
      candidates: sampleCandidates,
      solvedIds: new Set(['two-sum']),
      retentionQueue: sampleRetentionQueue,
      weakTopicSeeds: [],
    })

    assert.equal(rebalanced.record.reason, 'missed_days')
    assert.ok(rebalanced.record.missedItemsCarried >= 1)
    const pastDaysAfter = rebalanced.schedule.filter((d) => d.date < '2027-01-03')
    for (const past of pastDaysAfter) {
      assert.equal(past.items.filter((i) => !i.completed).length, 0)
    }

    // Test ahead-of-schedule detection: complete a future day's item on day 1
    const day2FirstItem = schedule[1]?.items[0]
    assert.ok(day2FirstItem)
    const earlyProgress = new Map<string, ProgressSnapshotEntry>([
      [
        day2FirstItem.problemId,
        {
          problemId: day2FirstItem.problemId,
          solvedAt: '2027-01-01T12:00:00.000Z',
        },
      ],
    ])
    const ahead = hydrateTargetStudyPlan(basePlan, earlyProgress, '2027-01-01')
    assert.equal(ahead.rebalanceStatus.completedEarlyCount, 1)
    assert.equal(ahead.rebalanceStatus.paceStatus, 'ahead')
    assert.equal(ahead.rebalanceStatus.needsRebalance, true)
  })
})

describe('TargetStudyPlan API Route Integration', () => {
  test('mounts /api/study-plans/custom and enforces Zod request validation', async (t) => {
    const express = (await import('express')).default
    const targetStudyPlansRouter = (await import('../routes/targetStudyPlans')).default
    const { errorHandler } = await import('../middleware/errorHandler')

    const testApp = express()
    testApp.use(express.json())
    testApp.use('/api/study-plans/custom', targetStudyPlansRouter)
    testApp.use(errorHandler)

    const server = testApp.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())

    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    const invalidCreate = await fetch(`${base}/api/study-plans/custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hoursPerWeek: 10, track: 'swe' }),
    })
    assert.equal(invalidCreate.status, 400)

    const invalidTrack = await fetch(`${base}/api/study-plans/custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presetWeeks: 8, hoursPerWeek: 10, track: 'invalid' }),
    })
    assert.equal(invalidTrack.status, 400)

    const invalidPatch = await fetch(`${base}/api/study-plans/custom/plan_abc`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unsupportedKey: 123 }),
    })
    assert.equal(invalidPatch.status, 400)

    const invalidRebalance = await fetch(`${base}/api/study-plans/custom/active/rebalance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'unknown_reason' }),
    })
    assert.equal(invalidRebalance.status, 400)
  })
})
