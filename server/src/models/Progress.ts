import { Schema, model } from 'mongoose'

const SolvedEntrySchema = new Schema(
  {
    solvedAt: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    title: String,
    category: String,
    difficulty: String,
    type: { type: String, enum: ['coding', 'mcq', 'trick', 'debug', 'ui'], default: 'coding' },
    reviewInterval: { type: Number, default: 1 },
    lastReviewedAt: { type: String },
    nextReviewDue: { type: String },
    executionTimeMs: { type: Number },
    memoryBytes: { type: Number },
    memoryUsageMb: { type: Number },
    runCount: { type: Number, default: 1 },
    runTimings: { type: [Schema.Types.Mixed], default: [] },
    acceptedCode: { type: String },
    recallCount: { type: Number, default: 0 },
    recallSkipped: { type: Number, default: 0 },
    lastRecalledAt: { type: String },
    complexityAttempts: { type: Number, default: 0 },
    complexityCorrectCount: { type: Number, default: 0 },
    lastTimeComplexity: { type: String },
    lastSpaceComplexity: { type: String },
    lastComplexityCorrect: { type: Boolean },
    lastComplexityCheckedAt: { type: String },
    followUpAttempts: { type: Number, default: 0 },
    followUpPassedCount: { type: Number, default: 0 },
    completedFollowUps: { type: [Number], default: [] },
    lastFollowUpAt: { type: String },
  },
  { _id: false },
)

const ProgressSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, default: 'default' },
    solvedProblems: { type: Map, of: SolvedEntrySchema, default: {} },
    lastActiveDate: { type: String, default: '' },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    dismissedBackupMilestone: { type: Number, default: 0 },
    dailyStreak: { type: Number, default: 0 },
    longestDailyStreak: { type: Number, default: 0 },
    lastDailySolvedAt: { type: String },
    completedDailies: { type: [String], default: [] },
    readArticles: { type: [String], default: [] },
    bookmarkedArticles: { type: [String], default: [] },
    readingStreak: { type: Number, default: 0 },
    longestReadingStreak: { type: Number, default: 0 },
    lastArticleReadAt: { type: String },
    readingHistory: {
      type: [
        new Schema(
          {
            articleId: String,
            date: String,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    articleNotes: { type: Map, of: String, default: {} },
    articleQuizScores: {
      type: Map,
      of: new Schema(
        {
          score: { type: Number, default: 0 },
          total: { type: Number, default: 0 },
          completedAt: { type: String, default: '' },
        },
        { _id: false },
      ),
      default: {},
    },
  },
  { timestamps: true, optimisticConcurrency: true },
)

export const Progress = model('Progress', ProgressSchema)
