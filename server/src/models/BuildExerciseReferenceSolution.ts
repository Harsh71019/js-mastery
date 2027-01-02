import { Schema, model } from 'mongoose'
import {
  BUILD_EXERCISE_FILE_LANGUAGES,
  BUILD_EXERCISE_SCHEMA_VERSION,
} from '../types/schemas/buildExerciseSchemas'

const ReferenceSolutionFileSubSchema = new Schema(
  {
    path: { type: String, required: true },
    language: { type: String, enum: BUILD_EXERCISE_FILE_LANGUAGES, required: true },
    content: { type: String, required: true },
  },
  { _id: false, minimize: false },
)

/**
 * Stored in a separate collection from `build_exercises` so public exercise
 * queries can never accidentally project or leak reference solutions.
 */
const BuildExerciseReferenceSolutionSchema = new Schema(
  {
    schemaVersion: { type: Number, required: true, default: BUILD_EXERCISE_SCHEMA_VERSION },
    exerciseId: { type: String, required: true },
    variantId: { type: String, required: true },
    files: { type: [ReferenceSolutionFileSubSchema], required: true },
    explanation: { type: String, required: true },
    keyDecisions: { type: [String], default: [] },
  },
  { timestamps: true, minimize: false, collection: 'build_exercise_reference_solutions' },
)

BuildExerciseReferenceSolutionSchema.index({ exerciseId: 1, variantId: 1 }, { unique: true })

export const BuildExerciseReferenceSolution = model(
  'BuildExerciseReferenceSolution',
  BuildExerciseReferenceSolutionSchema,
)
