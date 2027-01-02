import { Schema, model } from 'mongoose'

const TestCaseSchema = new Schema(
  {
    input: { type: Schema.Types.Mixed, required: true },
    expected: { type: Schema.Types.Mixed },
    label: { type: String },
    hidden: { type: Boolean },
    isEval: { type: Boolean },
    isGenerator: { type: Boolean },
    isIterable: { type: Boolean },
    isAsyncGenerator: { type: Boolean },
    isAsyncIterable: { type: Boolean },
    take: { type: Number },
    testRunnerWrapper: { type: String },
    spreadInput: { type: Boolean },
  },
  { _id: false, minimize: false },
)

const TraceTableSchema = new Schema(
  {
    inputLabel: { type: String, required: true },
    columns: { type: [String], required: true },
    rows: { type: [Schema.Types.Mixed], required: true },
  },
  { _id: false, minimize: false },
)

const FollowUpSchema = new Schema(
  {
    prompt: { type: String, required: true },
    constraintHint: { type: String, required: true },
    tests: { type: [TestCaseSchema], required: true },
    optimalComplexity: { type: String, required: true },
    functionName: { type: String },
    testRunnerWrapper: { type: String },
    solution: { type: String },
  },
  { _id: false, minimize: false },
)

const ApproachSchema = new Schema(
  {
    name: { type: String, required: true },
    intuition: { type: String, required: true },
    timeComplexity: { type: String, required: true },
    spaceComplexity: { type: String, required: true },
    code: { type: String, required: true },
    keyInvariant: { type: String, required: true },
  },
  { _id: false, minimize: false },
)

const UiCheckSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    testCode: { type: String, required: true },
  },
  { _id: false, minimize: false },
)

const ProgressiveHintStepSchema = new Schema(
  {
    level: { type: Number, enum: [1, 2, 3, 4, 5], required: true },
    kind: {
      type: String,
      enum: ['guiding_question', 'concept', 'api_pointer', 'pseudocode', 'worked_solution'],
      required: true,
    },
    title: { type: String },
    content: { type: String, required: true },
  },
  { _id: false, minimize: false },
)

const CompanyStatSchema = new Schema(
  {
    slug: { type: String, required: true },
    frequency: { type: Number, enum: [1, 2, 3, 4, 5], required: true },
    recency: { type: String, enum: ['30d', '3m', '6m', '1y'], required: true },
  },
  { _id: false, minimize: false },
)

const ProblemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: ['coding', 'mcq', 'trick', 'debug', 'ui'],
      default: 'coding',
    },
    category: { type: String, required: true },
    difficulty: { type: String, enum: ['Beginner', 'Easy', 'Medium', 'Hard'], required: true },
    description: { type: String },
    patternTag: { type: String, required: true },
    patternExplanation: { type: String, required: true },
    estimatedMinutes: { type: Number, required: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published' },
    collectionId: { type: String, default: 'general' },
    companies: { type: [String], default: [] },
    companyStats: { type: [CompanyStatSchema], default: undefined },

    // Coding-only (optional for mcq/trick)
    functionName: { type: String },
    whatShouldHappen: { type: [String] },
    starterCode: { type: String },
    solution: { type: String },
    approaches: { type: [ApproachSchema], default: undefined },
    traceTable: { type: TraceTableSchema },
    skeletonHint: { type: String },
    progressiveHints: { type: [ProgressiveHintStepSchema], default: undefined },
    testRunnerWrapper: { type: String },
    tests: { type: [TestCaseSchema] },
    followUps: { type: [FollowUpSchema], default: undefined },
    optimalTimeComplexity: { type: String },
    optimalSpaceComplexity: { type: String },
    complexityExplanation: { type: String },

    // MCQ / trick fields
    options: { type: [String], default: undefined },
    correctIndex: { type: Number },
    explanation: { type: String },

    // Trick-only fields
    codeSnippet: { type: String },
    gotchaExplanation: { type: String },

    // UI / DOM Sandbox fields
    starterHtml: { type: String },
    starterCss: { type: String },
    starterJs: { type: String },
    solutionHtml: { type: String },
    solutionCss: { type: String },
    solutionJs: { type: String },
    uiChecks: { type: [UiCheckSchema], default: undefined },
  },
  { timestamps: true, minimize: false },
)

ProblemSchema.index({ status: 1, category: 1, difficulty: 1 })
ProblemSchema.index({ status: 1, collectionId: 1 })
ProblemSchema.index({ status: 1, companies: 1 })
ProblemSchema.index({ status: 1, 'companyStats.slug': 1, 'companyStats.frequency': -1 })
ProblemSchema.index({ status: 1, 'companyStats.slug': 1, 'companyStats.recency': 1, 'companyStats.frequency': -1 })
ProblemSchema.index({ status: 1, patternTag: 1 })
ProblemSchema.index({ status: 1, type: 1 })
ProblemSchema.index(
  { title: 'text', patternTag: 'text', companies: 'text', description: 'text' },
  {
    name: 'problem_search_text_idx',
    weights: {
      title: 10,
      patternTag: 6,
      companies: 4,
      description: 1,
    },
  },
)

export const Problem = model('Problem', ProblemSchema)
