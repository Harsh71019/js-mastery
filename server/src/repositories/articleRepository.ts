import { Article } from '../models/Article'
import { withAggregateMaxTime, withMaxTime } from '../utils/requestContext'

export interface ArticleFilters {
  company?: string
  region?: string
  tags?: string
  difficulty?: string
  domain?: string
  search?: string
}

export interface ArticlePaginationOptions {
  skip?: number
  limit?: number
}

const LIST_PROJECTION = {
  _id: 0,
  __v: 0,
  content: 0,
  codeSnippets: 0,
  knowledgeCheck: 0,
  interviewQuestions: 0,
} as const

export const findPublished = (
  filter: Record<string, unknown>,
  pagination?: ArticlePaginationOptions,
) => {
  const query = withMaxTime(
    Article.find({ ...filter, status: 'published' }, LIST_PROJECTION).sort({ createdAt: -1 }),
  )
  if (pagination?.skip) query.skip(pagination.skip)
  if (pagination?.limit) query.limit(pagination.limit)
  return query.lean()
}

export const findAllPublishedSortedById = () =>
  withMaxTime(
    Article.find({ status: 'published' }, LIST_PROJECTION).sort({ id: 1 }),
  ).lean()

export const findAllPublishedIdsAndDomains = () =>
  withMaxTime(
    Article.find({ status: 'published' }, { _id: 0, id: 1, domain: 1 }).sort({ id: 1 }),
  ).lean()

export const findByIdPublished = (id: string) =>
  withMaxTime(Article.findOne({ id, status: 'published' }, { _id: 0, __v: 0 })).lean()

export const countPublished = (filter: Record<string, unknown> = {}) =>
  withMaxTime(Article.countDocuments({ ...filter, status: 'published' }))

export const aggregateDomainCounts = async (): Promise<Array<{ _id: string; count: number }>> => {
  return withAggregateMaxTime(
    Article.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$domain', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  )
}

export const upsertOne = (id: string, doc: Record<string, unknown>) =>
  withMaxTime(
    Article.updateOne(
      { id },
      { $set: { ...doc, status: doc.status ?? 'published' } },
      { upsert: true },
    ),
  )
