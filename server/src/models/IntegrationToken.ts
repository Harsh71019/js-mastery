import { createHash, randomBytes } from 'node:crypto'
import { Schema, model } from 'mongoose'
import { BB02_ID_REGEX } from '../utils/bb02Contract'

export const BRANCHBOOK_INTEGRATION = 'branchbook' as const
export const BRANCHBOOK_READ_SCOPE = 'read:stats' as const
export const BRANCHBOOK_TOKEN_REGEX = /^[A-Za-z0-9._~-]{16,4096}$/

export interface IIntegrationToken {
  tokenId: string
  userId: string
  ownerAlias: string
  integration: string
  scope: string
  tokenHash: string
  label: string
  expiresAt: Date | null
  revokedAt: Date | null
  lastUsedAt: Date | null
  createdAt?: Date
  updatedAt?: Date
}

const IntegrationTokenSchema = new Schema<IIntegrationToken>(
  {
    tokenId: {
      type: String,
      required: true,
      unique: true,
      match: BB02_ID_REGEX,
    },
    userId: { type: String, required: true, index: true },
    ownerAlias: {
      type: String,
      required: true,
      match: BB02_ID_REGEX,
      index: true,
    },
    // Intentionally unconstrained strings so auth middleware explicitly rejects
    // non-branchbook integrations or write-capable scopes with 403.
    integration: { type: String, required: true, default: BRANCHBOOK_INTEGRATION },
    scope: { type: String, required: true, default: BRANCHBOOK_READ_SCOPE },
    tokenHash: { type: String, required: true, unique: true, select: false },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

IntegrationTokenSchema.index({ userId: 1, integration: 1, createdAt: -1 })

export const IntegrationToken = model<IIntegrationToken>(
  'IntegrationToken',
  IntegrationTokenSchema,
)

export const hashIntegrationToken = (rawToken: string): string =>
  createHash('sha256').update(rawToken).digest('hex')

export const generateBranchbookToken = (): string =>
  `ycbb_${randomBytes(24).toString('hex')}`

export const generateTokenId = (): string =>
  `tok-${randomBytes(8).toString('hex')}`

export const generateOwnerAlias = (): string =>
  `owner-${randomBytes(6).toString('hex')}`
