import type { RequestHandler } from 'express'
import { env } from '../config/env'
import {
  BRANCHBOOK_INTEGRATION,
  BRANCHBOOK_READ_SCOPE,
  BRANCHBOOK_TOKEN_REGEX,
  IntegrationToken,
  hashIntegrationToken,
} from '../models/IntegrationToken'
import { matchesSecret } from './ownerAuth'

const extractBearerToken = (header: string | undefined): string | null => {
  if (!header) return null
  const parts = header.trim().split(/\s+/)
  const scheme = parts[0]
  const token = parts[1]
  if (parts.length !== 2 || !scheme || !token || scheme.toLowerCase() !== 'bearer') {
    return null
  }
  if (!BRANCHBOOK_TOKEN_REGEX.test(token)) {
    return null
  }
  return token
}

/**
 * Read-only Bearer auth middleware for `/api/integrations/branchbook/v1/*`.
 *
 * - Accepts only GET and HEAD (405 otherwise).
 * - Ignores owner session cookies.
 * - Rejects missing, malformed, unknown, revoked, expired tokens and ADMIN_TOKEN with 401.
 * - Rejects non-branchbook integrations or non-`read:stats` scopes with 403.
 * - Never sets cookies; enforces `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
 */
export const branchbookAuth: RequestHandler = async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  res.set('X-Content-Type-Options', 'nosniff')

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.set('Allow', 'GET, HEAD').status(405).json({ error: 'Method not allowed' })
    return
  }

  const rawToken = extractBearerToken(req.headers.authorization)
  if (!rawToken) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  if (env.ADMIN_TOKEN && matchesSecret(rawToken, env.ADMIN_TOKEN)) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  try {
    const tokenHash = hashIntegrationToken(rawToken)
    const record = await IntegrationToken.findOne({ tokenHash })
      .select('tokenId userId ownerAlias integration scope expiresAt revokedAt')
      .lean()

    if (!record) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }

    if (record.revokedAt) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }

    if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }

    if (
      record.integration !== BRANCHBOOK_INTEGRATION ||
      record.scope !== BRANCHBOOK_READ_SCOPE
    ) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    await IntegrationToken.updateOne(
      { _id: record._id },
      { $set: { lastUsedAt: new Date() } },
    )

    req.userId = record.userId
    req.branchbookOwnerId = record.ownerAlias
    req.branchbookTokenId = record.tokenId
    next()
  } catch (error) {
    next(error)
  }
}
