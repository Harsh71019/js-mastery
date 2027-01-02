import type { FilterQuery } from 'mongoose'
import { BuildExercise } from '../models/BuildExercise'
import { BuildExerciseReferenceSolution } from '../models/BuildExerciseReferenceSolution'
import type {
  BuildExerciseInput,
  BuildExerciseReferenceSolutionInput,
} from '../types/schemas/buildExerciseSchemas'
import { withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

export const PUBLIC_EXERCISE_PROJECTION = {
  _id: 0,
  __v: 0,
  privateChecks: 0,
  hints: 0,
  'variants.privateCheckOverrides': 0,
} as const

export const countPublishedByRuntime = async (
  signal?: AbortSignal,
): Promise<Array<{ runtime: string; count: number }>> => {
  const rows = await withAggregateMaxTime(
    BuildExercise.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'published' } },
      { $group: { _id: '$runtime', count: { $sum: 1 } } },
    ]),
    undefined,
    signal,
  )
  return rows.map((row) => ({ runtime: row._id, count: row.count }))
}

export const findPublicList = (
  filter: FilterQuery<unknown>,
  skip: number,
  limit: number,
  signal?: AbortSignal,
) =>
  Promise.all([
    withMaxTime(
      BuildExercise.find(filter, PUBLIC_EXERCISE_PROJECTION)
        .sort({ runtime: 1, difficulty: 1, id: 1 })
        .skip(skip)
        .limit(limit),
      undefined,
      signal,
    ).lean(),
    withMaxTime(BuildExercise.countDocuments(filter), undefined, signal),
  ])

export const findPublicById = (id: string, signal?: AbortSignal) =>
  withMaxTime(
    BuildExercise.findOne({ id, status: 'published' }, PUBLIC_EXERCISE_PROJECTION),
    undefined,
    signal,
  ).lean()

export const findFullById = (id: string, signal?: AbortSignal) =>
  withMaxTime(
    BuildExercise.findOne({ id })
      .select('+privateChecks +hints +variants.privateCheckOverrides -_id -__v'),
    undefined,
    signal,
  ).lean()

export const findAllPrerequisiteLinks = (signal?: AbortSignal) =>
  withMaxTime(
    BuildExercise.find({}, { _id: 0, id: 1, prerequisiteExerciseIds: 1 }),
    undefined,
    signal,
  ).lean()

export const upsertExercise = (doc: BuildExerciseInput) =>
  BuildExercise.findOneAndUpdate(
    { id: doc.id },
    {
      $set: {
        ...doc,
        privateCheckCount: doc.privateChecks.length,
      },
    },
    { upsert: true, new: true, runValidators: true, projection: { _id: 0, __v: 0 } },
  ).lean()

export const upsertReferenceSolution = (doc: BuildExerciseReferenceSolutionInput) =>
  BuildExerciseReferenceSolution.findOneAndUpdate(
    { exerciseId: doc.exerciseId, variantId: doc.variantId },
    { $set: doc },
    { upsert: true, new: true, runValidators: true, projection: { _id: 0, __v: 0 } },
  ).lean()

export const findReferenceSolution = (
  exerciseId: string,
  variantId: string,
  signal?: AbortSignal,
) =>
  withMaxTime(
    BuildExerciseReferenceSolution.findOne(
      { exerciseId, variantId },
      { _id: 0, __v: 0 },
    ),
    undefined,
    signal,
  ).lean()
