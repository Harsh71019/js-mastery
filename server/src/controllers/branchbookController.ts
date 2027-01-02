import { catchAsync } from '../middleware/catchAsync'
import { BadRequestError } from '../middleware/AppError'
import * as branchbookService from '../services/branchbookService'
import * as branchbookLiveSyncService from '../services/branchbookLiveSyncService'
import { BRANCHBOOK_DEFAULT_PAGE_LIMIT, BRANCHBOOK_MAX_PAGE_LIMIT } from '../utils/branchbookFeed'

const requireBranchbookOwnerId = (ownerId: string | undefined): string => {
  if (!ownerId) {
    throw new BadRequestError('Missing Branchbook owner alias')
  }
  return ownerId
}

export const createToken = catchAsync(async (req, res) => {
  const result = await branchbookService.createBranchbookToken(req.userId, req.body)
  res.set('Cache-Control', 'no-store').status(201).json({ data: result })
})

export const listTokens = catchAsync(async (req, res) => {
  const tokens = await branchbookService.listBranchbookTokens(req.userId)
  res.set('Cache-Control', 'no-store').json({ data: tokens })
})

export const revokeToken = catchAsync(async (req, res) => {
  const tokenId = req.params.tokenId ?? ''
  const result = await branchbookService.revokeBranchbookToken(req.userId, tokenId)
  res.set('Cache-Control', 'no-store').json({ data: result })
})

export const getSummary = catchAsync(async (req, res) => {
  const ownerId = requireBranchbookOwnerId(req.branchbookOwnerId)
  const summary = await branchbookService.getBranchbookSummary(req.userId, ownerId)
  res.json(summary)
})

export const getEvents = catchAsync(async (req, res) => {
  const ownerId = requireBranchbookOwnerId(req.branchbookOwnerId)
  const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined

  let limit = BRANCHBOOK_DEFAULT_PAGE_LIMIT
  if (req.query.limit !== undefined) {
    const raw = typeof req.query.limit === 'string' ? req.query.limit.trim() : ''
    if (!/^\d+$/.test(raw)) {
      throw new BadRequestError(`limit must be an integer between 1 and ${BRANCHBOOK_MAX_PAGE_LIMIT}`)
    }
    limit = Number(raw)
  }

  const events = await branchbookService.getBranchbookEvents(req.userId, ownerId, {
    cursor,
    limit,
  })
  res.json(events)
})

export const getStats = catchAsync(async (req, res) => {
  const ownerId = requireBranchbookOwnerId(req.branchbookOwnerId)
  const stats = await branchbookService.getBranchbookStats(req.userId, ownerId)
  res.json(stats)
})

export const getChanges = catchAsync(async (req, res) => {
  const ownerId = requireBranchbookOwnerId(req.branchbookOwnerId)
  const after = typeof req.query.after === 'string' ? req.query.after : undefined

  let limit = branchbookLiveSyncService.BRANCHBOOK_DEFAULT_CHANGES_LIMIT
  if (req.query.limit !== undefined) {
    const raw = typeof req.query.limit === 'string' ? req.query.limit.trim() : ''
    if (!/^\d+$/.test(raw)) {
      throw new BadRequestError(
        `limit must be an integer between 1 and ${branchbookLiveSyncService.BRANCHBOOK_MAX_CHANGES_LIMIT}`,
      )
    }
    limit = Number(raw)
  }

  const changes = branchbookLiveSyncService.getBranchbookChanges(req.userId, ownerId, {
    after,
    limit,
  })
  res.json(changes)
})

export const streamChanges = catchAsync(async (req, res) => {
  const ownerId = requireBranchbookOwnerId(req.branchbookOwnerId)
  const after = typeof req.query.after === 'string' ? req.query.after : undefined
  branchbookLiveSyncService.subscribeBranchbookStream(req.userId, ownerId, req, res, {
    after,
  })
})
