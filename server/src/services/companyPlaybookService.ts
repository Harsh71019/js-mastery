import * as problemRepo from '../repositories/problemRepository'
import { getOrLoadCatalogCache } from '../utils/catalogCache'
import {
  COMPANY_PLAYBOOKS,
  compareCompanyProblemPriority,
  findPlaybookDefinition,
  getAllowedRecencies,
  getCompanyStatForSlug,
  type CompanyFrequency,
  type CompanyPlaybookDefinition,
  type CompanyRecency,
  type CompanyStat,
} from '../utils/companyStats'

export interface PlaybookProblemItem {
  id: string
  title: string
  category: string
  difficulty: string
  patternTag: string
  estimatedMinutes: number
  type?: string
  companies?: string[]
  companyStats?: CompanyStat[]
  frequency: CompanyFrequency
  recency: CompanyRecency
}

export interface CompanyPlaybookSummary {
  id: string
  companySlug: string
  title: string
  subtitle: string
  description: string
  focusAreas: readonly string[]
  totalProblems: number
  highFrequencyCount: number
  recent30dCount: number
  problemIds: string[]
}

export interface CompanyPlaybookDetail extends CompanyPlaybookSummary {
  recencyCounts: {
    all: number
    '30d': number
    '3m': number
    '6m': number
    '1y': number
  }
  problems: PlaybookProblemItem[]
}

interface RawPlaybookCandidate {
  id: string
  title: string
  category: string
  difficulty: string
  patternTag: string
  estimatedMinutes: number
  type?: string | null
  companies?: string[]
  companyStats?: CompanyStat[]
}

const getAllowedTypes = (def: CompanyPlaybookDefinition): (string | null)[] => {
  const types: (string | null)[] = ['coding', null]
  if (def.includeUi) types.push('ui')
  if (def.includeDebug) types.push('debug')
  return types
}

const normalizeCandidate = (
  doc: RawPlaybookCandidate,
  companySlug: string,
): PlaybookProblemItem => {
  const stat = getCompanyStatForSlug(doc.companyStats, companySlug)
  return {
    id: doc.id,
    title: doc.title,
    category: doc.category,
    difficulty: doc.difficulty,
    patternTag: doc.patternTag,
    estimatedMinutes: doc.estimatedMinutes,
    ...(doc.type ? { type: doc.type } : {}),
    ...(doc.companies ? { companies: doc.companies } : {}),
    ...(doc.companyStats ? { companyStats: doc.companyStats } : {}),
    frequency: stat?.frequency ?? 2,
    recency: stat?.recency ?? '1y',
  }
}

const loadRankedPlaybookItems = async (
  def: CompanyPlaybookDefinition,
): Promise<PlaybookProblemItem[]> => {
  const raw = (await problemRepo.findPublishedForCompanyPlaybook(
    def.companySlug,
    getAllowedTypes(def),
  )) as unknown as RawPlaybookCandidate[]

  return raw
    .map((doc) => normalizeCandidate(doc, def.companySlug))
    .sort((a, b) => compareCompanyProblemPriority(a, b, 'frequency'))
    .slice(0, def.targetCount)
}

export const getCompanyPlaybooks = (): Promise<CompanyPlaybookSummary[]> =>
  getOrLoadCatalogCache('companyPlaybooks', async () => {
    const results = await Promise.all(
      COMPANY_PLAYBOOKS.map(async (def) => {
        const items = await loadRankedPlaybookItems(def)
        return {
          id: def.id,
          companySlug: def.companySlug,
          title: def.title,
          subtitle: def.subtitle,
          description: def.description,
          focusAreas: def.focusAreas,
          totalProblems: items.length,
          highFrequencyCount: items.filter((p) => p.frequency >= 4).length,
          recent30dCount: items.filter((p) => p.recency === '30d').length,
          problemIds: items.map((p) => p.id),
        }
      }),
    )
    return results
  })

export interface PlaybookFilterOptions {
  recency?: string
  difficulty?: string
  minFrequency?: number
  sort?: 'frequency' | 'recency'
}

export const getCompanyPlaybookBySlug = async (
  slugOrId: string,
  options: PlaybookFilterOptions = {},
): Promise<CompanyPlaybookDetail | null> => {
  const def = findPlaybookDefinition(slugOrId)
  if (!def) return null

  const allItems = await getOrLoadCatalogCache(
    `companyPlaybook:${def.id}`,
    () => loadRankedPlaybookItems(def),
  )

  const recencyCounts = {
    all: allItems.length,
    '30d': allItems.filter((p) => p.recency === '30d').length,
    '3m': allItems.filter((p) => p.recency === '30d' || p.recency === '3m').length,
    '6m': allItems.filter((p) => p.recency === '30d' || p.recency === '3m' || p.recency === '6m').length,
    '1y': allItems.length,
  }

  const allowedRecencies = getAllowedRecencies(options.recency)
  const filtered = allItems
    .filter((item) => {
      if (allowedRecencies && !allowedRecencies.includes(item.recency)) return false
      if (options.difficulty && options.difficulty !== 'all' && item.difficulty !== options.difficulty) {
        return false
      }
      if (options.minFrequency && item.frequency < options.minFrequency) return false
      return true
    })
    .sort((a, b) => compareCompanyProblemPriority(a, b, options.sort ?? 'frequency'))

  return {
    id: def.id,
    companySlug: def.companySlug,
    title: def.title,
    subtitle: def.subtitle,
    description: def.description,
    focusAreas: def.focusAreas,
    totalProblems: allItems.length,
    highFrequencyCount: allItems.filter((p) => p.frequency >= 4).length,
    recent30dCount: recencyCounts['30d'],
    problemIds: allItems.map((p) => p.id),
    recencyCounts,
    problems: filtered,
  }
}
