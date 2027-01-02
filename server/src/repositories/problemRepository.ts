import { type ClientSession, type FilterQuery, type PipelineStage, type Types } from 'mongoose'
import { Problem } from '../models/Problem'
import { type PaginationParams } from '../utils/pagination'
import { getAllowedRecencies } from '../utils/companyStats'
import { AGGREGATION_MAX_TIME_MS, throwIfAborted, withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

export interface FindProblemsOptions {
  sortByTextScore?: boolean
}

export interface CompanyFilterSortOptions {
  company: string
  recency?: string
  minFrequency?: number
  sort?: 'default' | 'frequency' | 'recency'
}

export const findPublished = async (
  filter: FilterQuery<unknown>,
  pagination: PaginationParams,
  options: FindProblemsOptions = {},
) => {
  const queryFilter = { ...filter, status: 'published' }
  if (options.sortByTextScore) {
    const [docs, total] = await Promise.all([
      withMaxTime(
        Problem.find(queryFilter, {
          id: 1,
          title: 1,
          category: 1,
          difficulty: 1,
          patternTag: 1,
          estimatedMinutes: 1,
          type: 1,
          companies: 1,
          companyStats: 1,
          _id: 0,
          score: { $meta: 'textScore' },
        })
          .sort({ score: { $meta: 'textScore' }, _id: 1 })
          .skip(pagination.skip)
          .limit(pagination.limit),
      ).lean(),
      withMaxTime(Problem.countDocuments(queryFilter)),
    ])
    const problems = docs.map((doc) => {
      const { score: _score, ...rest } = doc as Record<string, unknown>
      return rest
    })
    return [problems, total] as const
  }

  return Promise.all([
    withMaxTime(
      Problem.find(queryFilter)
        .select('id title category difficulty patternTag estimatedMinutes type companies companyStats -_id')
        .sort({ _id: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
    ).lean(),
    withMaxTime(Problem.countDocuments(queryFilter)),
  ])
}

export const findPublishedByCompanyWithStats = async (
  filter: FilterQuery<unknown>,
  pagination: PaginationParams,
  options: CompanyFilterSortOptions,
) => {
  const { company, recency, minFrequency, sort = 'frequency' } = options
  const allowedRecencies = getAllowedRecencies(recency)
  const hasStatFilter = Boolean(allowedRecencies || (minFrequency && minFrequency > 1))

  const elemMatch: Record<string, unknown> = { slug: company }
  if (allowedRecencies) {
    elemMatch.recency = { $in: [...allowedRecencies] }
  }
  if (minFrequency && minFrequency >= 1) {
    elemMatch.frequency = { $gte: minFrequency }
  }

  const companyMatch: Record<string, unknown> = hasStatFilter
    ? { companyStats: { $elemMatch: elemMatch } }
    : { $or: [{ 'companyStats.slug': company }, { companies: company }] }

  const cleanFilter: Record<string, unknown> = { ...filter }
  delete cleanFilter.companies

  const matchStage: Record<string, unknown> = {
    $and: [
      { status: 'published' },
      cleanFilter,
      companyMatch,
    ],
  }

  const sortSpec: Record<string, 1 | -1> =
    sort === 'recency'
      ? { _companyRecencyRank: 1, _companyFrequency: -1, _id: 1 }
      : sort === 'default'
        ? { _id: 1 }
        : { _companyFrequency: -1, _companyRecencyRank: 1, _id: 1 }

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    {
      $addFields: {
        _matchedCompanyStat: {
          $first: {
            $filter: {
              input: { $ifNull: ['$companyStats', []] },
              as: 'stat',
              cond: { $eq: ['$$stat.slug', company] },
            },
          },
        },
      },
    },
    {
      $addFields: {
        _companyFrequency: { $ifNull: ['$_matchedCompanyStat.frequency', 0] },
        _companyRecencyRank: {
          $switch: {
            branches: [
              { case: { $eq: ['$_matchedCompanyStat.recency', '30d'] }, then: 1 },
              { case: { $eq: ['$_matchedCompanyStat.recency', '3m'] }, then: 2 },
              { case: { $eq: ['$_matchedCompanyStat.recency', '6m'] }, then: 3 },
              { case: { $eq: ['$_matchedCompanyStat.recency', '1y'] }, then: 4 },
            ],
            default: 5,
          },
        },
      },
    },
    { $sort: sortSpec },
    {
      $facet: {
        data: [
          { $skip: pagination.skip },
          { $limit: pagination.limit },
          {
            $project: {
              _id: 0,
              id: 1,
              title: 1,
              category: 1,
              difficulty: 1,
              patternTag: 1,
              estimatedMinutes: 1,
              type: 1,
              companies: 1,
              companyStats: 1,
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ]

  const [result] = await Problem.aggregate<{
    data: Record<string, unknown>[]
    total: Array<{ count: number }>
  }>(pipeline)

  return [result?.data ?? [], result?.total[0]?.count ?? 0] as const
}

export const findPublishedForCompanyPlaybook = (
  companySlug: string,
  allowedTypes: readonly (string | null)[],
) =>
  Problem.find({
    status: 'published',
    type: { $in: [...allowedTypes] },
    $or: [{ 'companyStats.slug': companySlug }, { companies: companySlug }],
  })
    .select('id title category difficulty patternTag estimatedMinutes type companies companyStats -_id')
    .lean()

export const findPublishedByIds = (ids: readonly string[]) =>
  withMaxTime(
    Problem.find({ id: { $in: [...ids] }, status: 'published' })
      .select('id title category difficulty patternTag estimatedMinutes type companies companyStats -_id'),
  ).lean()

export const findPublishedMetaByIds = (ids: readonly string[]) =>
  ids.length === 0
    ? Promise.resolve([])
    : withMaxTime(
        Problem.find(
          { id: { $in: [...ids] }, status: 'published' },
          { id: 1, title: 1, category: 1, _id: 0 },
        ),
      ).lean()

export const findByIdPublished = (id: string) =>
  withMaxTime(
    Problem.findOne(
      { id, status: 'published' },
      { _id: 0, __v: 0, status: 0, createdAt: 0, updatedAt: 0 },
    ),
  ).lean()

export const findByIdPublishedWithMongoId = (id: string) =>
  withMaxTime(
    Problem.findOne(
      { id, status: 'published' },
      { __v: 0, status: 0, createdAt: 0, updatedAt: 0 },
    ),
  ).lean()

export const findMongoIdByProblemId = (id: string) =>
  withMaxTime(Problem.findOne({ id, status: 'published' }, { _id: 1 })).lean()

export const findPrevNext = async (mongoId: Types.ObjectId, type?: string) => {
  const typeFilter =
    type === 'mcq' || type === 'trick'
      ? { type: { $in: ['mcq', 'trick'] } }
      : type === 'debug'
        ? { type: 'debug' }
        : type === 'ui'
          ? { type: 'ui' }
        : { type: { $in: ['coding', null] } }

  const [prev, next] = await Promise.all([
    withMaxTime(
      Problem.findOne(
        { _id: { $lt: mongoId }, status: 'published', ...typeFilter },
        { id: 1, _id: 0 },
      ).sort({ _id: -1 }),
    ).lean(),
    withMaxTime(
      Problem.findOne(
        { _id: { $gt: mongoId }, status: 'published', ...typeFilter },
        { id: 1, _id: 0 },
      ).sort({ _id: 1 }),
    ).lean(),
  ])
  return { prevId: prev?.id ?? null, nextId: next?.id ?? null }
}

export const findTestsById = (id: string) =>
  withMaxTime(
    Problem.findOne({ id, status: 'published' }, { _id: 0, tests: 1, testRunnerWrapper: 1, followUps: 1 }),
  ).lean()

export const findAllPublishedIds = (session?: ClientSession) =>
  withMaxTime(
    Problem.find({ status: 'published' }, { id: 1, _id: 0 }, { session }).sort({ _id: 1 }),
  ).lean()

export const findPublishedCodingSummaries = (ids?: readonly string[]) =>
  withMaxTime(
    Problem.find({ status: 'published', type: { $in: ['coding', null] }, ...(ids && { id: { $in: ids } }) })
      .select('id title category difficulty estimatedMinutes -_id'),
  )
    .lean()
    .then((problems) => problems.map(({ id, title, category, difficulty, estimatedMinutes }) =>
      ({ id, title, category, difficulty, estimatedMinutes }),
    ))

export const findPublishedCodingCandidates = (filter: FilterQuery<unknown> = {}) =>
  withMaxTime(
    Problem.find({ status: 'published', type: { $in: ['coding', null] }, ...filter })
      .select('id title type category difficulty patternTag companies estimatedMinutes starterCode -_id'),
  ).lean()

export const findPublishedStudyPlanCandidates = (includeUi = false) =>
  withMaxTime(
    Problem.find({
      status: 'published',
      type: { $in: includeUi ? ['coding', 'ui', null] : ['coding', null] },
    })
      .select('id title type category difficulty patternTag collectionId companies estimatedMinutes -_id'),
  ).lean()

export const findPublishedCodingForRoadmap = () =>
  withMaxTime(
    Problem.find({ status: 'published', type: { $in: ['coding', null] } })
      .select('id title category difficulty patternTag patternExplanation estimatedMinutes -_id'),
  ).lean()

export const findPublishedCodingForFlashDrill = () =>
  withMaxTime(
    Problem.find({ status: 'published', type: { $in: ['coding', null] } })
      .select(
        'id title category difficulty patternTag patternExplanation description whatShouldHappen companies optimalTimeComplexity optimalSpaceComplexity tests -_id',
      ),
  ).lean()

export const findPublishedFullByIds = (ids: readonly string[]) =>
  ids.length === 0
    ? Promise.resolve([])
    : withMaxTime(
        Problem.find(
          { id: { $in: [...ids] }, status: 'published' },
          { _id: 0, __v: 0, status: 0, createdAt: 0, updatedAt: 0 },
        ),
      ).lean()

export const findQuizProblems = () =>
  withMaxTime(
    Problem.find(
      { status: 'published', type: { $in: ['mcq', 'trick'] } },
      { id: 1, title: 1, type: 1, category: 1, difficulty: 1, patternTag: 1, _id: 0 },
    ),
  ).lean()

export const aggregatePatterns = () =>
  withAggregateMaxTime(
    Problem.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$patternTag', count: { $sum: 1 } } },
      { $project: { _id: 0, tag: '$_id', count: 1 } },
      { $sort: { count: -1, tag: 1 } },
    ]),
  )

export const aggregateCategoryCounts = () =>
  withAggregateMaxTime(
    Problem.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $project: { _id: 0, slug: '$_id', count: 1 } },
      { $sort: { slug: 1 } },
    ]),
  )

export const aggregateCollectionCounts = () =>
  withAggregateMaxTime(
    Problem.aggregate([
      { $match: { status: 'published', collectionId: { $exists: true, $ne: 'general' } } },
      { $group: { _id: '$collectionId', count: { $sum: 1 } } },
      { $project: { _id: 0, id: '$_id', count: 1 } },
      { $sort: { id: 1 } },
    ]),
  )

export const aggregateCompanyCounts = () =>
  withAggregateMaxTime(
    Problem.aggregate([
      {
        $match: {
          status: 'published',
          $or: [
            { companies: { $exists: true, $ne: [] } },
            { companyStats: { $exists: true, $ne: [] } },
          ],
        },
      },
      {
        $project: {
          entries: {
            $cond: {
              if: { $gt: [{ $size: { $ifNull: ['$companyStats', []] } }, 0] },
              then: '$companyStats',
              else: {
                $map: {
                  input: { $ifNull: ['$companies', []] },
                  as: 'slug',
                  in: { slug: '$$slug', frequency: 0, recency: null },
                },
              },
            },
          },
        },
      },
      { $unwind: '$entries' },
      {
        $group: {
          _id: '$entries.slug',
          count: { $sum: 1 },
          highFrequencyCount: {
            $sum: { $cond: [{ $gte: ['$entries.frequency', 4] }, 1, 0] },
          },
          recent30dCount: {
            $sum: { $cond: [{ $eq: ['$entries.recency', '30d'] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          _id: 0,
          slug: '$_id',
          count: 1,
          highFrequencyCount: 1,
          recent30dCount: 1,
        },
      },
      { $sort: { count: -1, slug: 1 } },
    ]),
  )

export const upsertOne = (id: string, doc: Record<string, unknown>) =>
  Problem.updateOne(
    { id },
    { $setOnInsert: { ...doc, status: doc.status ?? 'draft' } },
    { upsert: true },
  )

export const bulkUpsertOnInsert = async (docs: Record<string, unknown>[], signal?: AbortSignal) => {
  throwIfAborted(signal)
  if (docs.length === 0) return { inserted: 0, skipped: 0 }
  const ops = docs.map((doc) => ({
    updateOne: {
      filter: { id: doc.id as string },
      update: {
        $setOnInsert: {
          ...doc,
          status: (doc.status as 'draft' | 'published' | undefined) ?? 'draft',
        },
      },
      upsert: true,
    },
  })) as Parameters<typeof Problem.bulkWrite>[0]
  const result = await Problem.bulkWrite(ops, { ordered: false })
  const inserted = result.upsertedCount
  return { inserted, skipped: docs.length - inserted }
}

// Admin
export const findAdmin = async (
  filter: FilterQuery<unknown>,
  pagination: PaginationParams,
  options: FindProblemsOptions = {},
) => {
  if (options.sortByTextScore) {
    const [docs, total] = await Promise.all([
      withMaxTime(
        Problem.find(filter, {
          id: 1,
          title: 1,
          category: 1,
          difficulty: 1,
          status: 1,
          patternTag: 1,
          estimatedMinutes: 1,
          createdAt: 1,
          _id: 0,
          score: { $meta: 'textScore' },
        })
          .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
          .skip(pagination.skip)
          .limit(pagination.limit),
      ).lean(),
      withMaxTime(Problem.countDocuments(filter)),
    ])
    const problems = docs.map((doc) => {
      const { score: _score, ...rest } = doc as Record<string, unknown>
      return rest
    })
    return [problems, total] as const
  }

  return Promise.all([
    withMaxTime(
      Problem.find(filter)
        .select('id title category difficulty status patternTag estimatedMinutes createdAt -_id')
        .skip(pagination.skip)
        .limit(pagination.limit)
        .sort({ createdAt: -1 }),
    ).lean(),
    withMaxTime(Problem.countDocuments(filter)),
  ])
}

export const aggregateAdminStats = () =>
  Promise.all([
    withAggregateMaxTime(Problem.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])),
    withAggregateMaxTime(
      Problem.aggregate([
        { $group: { _id: { category: '$category', status: '$status' }, count: { $sum: 1 } } },
        { $project: { _id: 0, category: '$_id.category', status: '$_id.status', count: 1 } },
        { $sort: { category: 1 } },
      ]),
    ),
  ])

export const findAdminById = (id: string) =>
  withMaxTime(Problem.findOne({ id }, { _id: 0, __v: 0 })).lean()

export const findDuplicate = (id: string, escapedTitle: string, functionName?: string) => {
  const conditions: Record<string, unknown>[] = [
    { id },
    { title: { $regex: `^${escapedTitle}$`, $options: 'i' } },
  ]
  if (functionName && functionName.trim()) {
    conditions.push({ functionName: functionName.trim() })
  }
  return withMaxTime(
    Problem.findOne({ $or: conditions }),
  )
    .select('id title functionName -_id')
    .lean()
}

export const findDuplicatesBatch = (
  ids: string[],
  escapedTitles: string[],
  functionNames: string[],
  signal?: AbortSignal,
) => {
  const conditions: Record<string, unknown>[] = []
  if (ids.length > 0) conditions.push({ id: { $in: ids } })
  if (escapedTitles.length > 0) {
    conditions.push({ title: { $in: escapedTitles.map((t) => new RegExp(`^${t}$`, 'i')) } })
  }
  if (functionNames.length > 0) conditions.push({ functionName: { $in: functionNames } })
  if (conditions.length === 0) return Promise.resolve([])
  return withMaxTime(
    Problem.find({ $or: conditions }),
    AGGREGATION_MAX_TIME_MS,
    signal,
  )
    .select('id title functionName -_id')
    .lean()
}

export const createOne = (doc: Record<string, unknown>) =>
  Problem.create({ ...doc, status: doc.status ?? 'draft' })

export const createMany = (docs: Record<string, unknown>[]) =>
  docs.length === 0
    ? Promise.resolve([])
    : Problem.insertMany(docs.map((doc) => ({ ...doc, status: doc.status ?? 'draft' })), { ordered: false })

export const patchOne = (id: string, updates: Record<string, unknown>) =>
  Problem.findOneAndUpdate(
    { id },
    { $set: updates },
    { new: true, runValidators: true, projection: { _id: 0, __v: 0 } },
  ).lean()

export const deleteOne = (id: string) =>
  Problem.deleteOne({ id })

export const setStatus = (id: string, status: 'published' | 'draft') =>
  Problem.findOneAndUpdate(
    { id },
    { $set: { status } },
    { new: true, projection: { id: 1, title: 1, status: 1, _id: 0 } },
  ).lean()
