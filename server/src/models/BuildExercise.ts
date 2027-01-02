import { Schema, model } from 'mongoose'
import {
  BUILD_CHECK_KINDS,
  BUILD_EXERCISE_DIFFICULTIES,
  BUILD_EXERCISE_FILE_LANGUAGES,
  BUILD_EXERCISE_MODES,
  BUILD_EXERCISE_RUNTIMES,
  BUILD_EXERCISE_SCHEMA_VERSION,
  BUILD_EXERCISE_STATUSES,
  BUILD_HINT_KINDS,
  BUILD_SETUP_PURPOSES,
  BUILD_VARIANT_KINDS,
} from '../types/schemas/buildExerciseSchemas'
import { BB02_CONTRACT_VERSION } from '../utils/bb02Contract'

const EditableFileSubSchema = new Schema(
  {
    path: { type: String, required: true },
    language: { type: String, enum: BUILD_EXERCISE_FILE_LANGUAGES, required: true },
    starterContent: { type: String, required: true },
    independentBlankContent: { type: String },
    description: { type: String },
  },
  { _id: false, minimize: false },
)

const FixedSetupFileSubSchema = new Schema(
  {
    path: { type: String, required: true },
    language: { type: String, enum: BUILD_EXERCISE_FILE_LANGUAGES, required: true },
    content: { type: String, required: true },
    readOnly: { type: Boolean, required: true, default: true },
    purpose: { type: String, enum: BUILD_SETUP_PURPOSES, required: true },
  },
  { _id: false, minimize: false },
)

const AllowedToolsSubSchema = new Schema(
  {
    modes: { type: [{ type: String, enum: BUILD_EXERCISE_MODES }], required: true },
    docsAllowed: { type: Boolean, required: true },
    progressiveHintsAllowed: { type: Boolean, required: true },
    aiAssistanceAllowed: { type: Boolean, required: true },
    externalPackages: { type: [String], default: [] },
  },
  { _id: false, minimize: false },
)

const VisibleExampleSubSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    inputSummary: { type: String, required: true },
    expectedSummary: { type: String, required: true },
    datasetName: { type: String },
  },
  { _id: false, minimize: false },
)

const SqlFixtureSubSchema = new Schema(
  {
    datasetId: { type: String, required: true },
    seedSql: { type: String, required: true },
    expectedRows: { type: [Schema.Types.Mixed], required: true },
    orderSensitive: { type: Boolean, default: false },
  },
  { _id: false, minimize: false },
)

const PrivateCheckSubSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    kind: { type: String, enum: BUILD_CHECK_KINDS, required: true },
    weight: { type: Number, required: true },
    criterionId: { type: String, required: true },
    checkCode: { type: String },
    sqlFixture: { type: SqlFixtureSubSchema },
    timeoutMs: { type: Number },
  },
  { _id: false, minimize: false },
)

const RubricCriterionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    description: { type: String, required: true },
    weight: { type: Number, required: true },
    required: { type: Boolean },
  },
  { _id: false, minimize: false },
)

const GradingRubricSubSchema = new Schema(
  {
    passingScore: { type: Number, required: true },
    criteria: { type: [RubricCriterionSubSchema], required: true },
  },
  { _id: false, minimize: false },
)

const BuildVariantSubSchema = new Schema(
  {
    variantId: { type: String, required: true },
    kind: { type: String, enum: BUILD_VARIANT_KINDS, required: true },
    title: { type: String, required: true },
    promptDelta: { type: String, required: true },
    transferFamily: { type: String },
    editableFileOverrides: { type: [EditableFileSubSchema], default: undefined },
    fixedSetupOverrides: { type: [FixedSetupFileSubSchema], default: undefined },
    privateCheckOverrides: { type: [PrivateCheckSubSchema], default: undefined, select: false },
    targetTimeMinutes: { type: Number },
  },
  { _id: false, minimize: false },
)

const ProgressiveHintSubSchema = new Schema(
  {
    level: { type: Number, enum: [1, 2, 3, 4], required: true },
    kind: { type: String, enum: BUILD_HINT_KINDS, required: true },
    content: { type: String, required: true },
  },
  { _id: false, minimize: false },
)

const BuildExerciseSchema = new Schema(
  {
    schemaVersion: { type: Number, required: true, default: BUILD_EXERCISE_SCHEMA_VERSION },
    contractVersion: { type: Number, required: true, default: BB02_CONTRACT_VERSION },
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    prompt: { type: String, required: true },
    status: { type: String, enum: BUILD_EXERCISE_STATUSES, default: 'published' },
    difficulty: { type: String, enum: BUILD_EXERCISE_DIFFICULTIES, required: true },
    runtime: { type: String, enum: BUILD_EXERCISE_RUNTIMES, required: true },
    frameworkVersion: { type: String },
    skillIds: { type: [String], required: true },
    prerequisiteExerciseIds: { type: [String], default: [] },
    prerequisiteSkillIds: { type: [String], default: [] },
    transferFamily: { type: String, required: true },
    targetTimeMinutes: { type: Number, required: true },
    allowedTools: { type: AllowedToolsSubSchema, required: true },
    editableFiles: { type: [EditableFileSubSchema], required: true },
    fixedSetupFiles: { type: [FixedSetupFileSubSchema], default: [] },
    visibleExamples: { type: [VisibleExampleSubSchema], required: true },
    privateChecks: { type: [PrivateCheckSubSchema], required: true, select: false },
    privateCheckCount: { type: Number, required: true, default: 0 },
    rubric: { type: GradingRubricSubSchema, required: true },
    variants: { type: [BuildVariantSubSchema], required: true },
    hints: { type: [ProgressiveHintSubSchema], default: undefined, select: false },
  },
  { timestamps: true, minimize: false, collection: 'build_exercises' },
)

BuildExerciseSchema.index({ status: 1, runtime: 1, difficulty: 1 })
BuildExerciseSchema.index({ status: 1, transferFamily: 1 })
BuildExerciseSchema.index({ status: 1, skillIds: 1 })

export const BuildExercise = model('BuildExercise', BuildExerciseSchema)
