import { z } from 'zod'

const EnvSchema = z.object({
  NODE_ENV:         z.enum(['development', 'production', 'test']).default('development'),
  PORT:             z.string().default('3001'),
  MONGODB_URI:      z.string().min(1),
  ALLOWED_ORIGINS:  z.string().optional(),
  ADMIN_TOKEN:      z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(8).default(0),
  RUNNER_BACKEND:   z.enum(['worker', 'remote']).default('worker'),
  RUNNER_REMOTE_URL: z.string().url().optional(),
  RUNNER_REMOTE_TOKEN: z.string().optional(),
  RUNNER_TIMEOUT_MS: z.coerce.number().int().min(250).max(15000).default(5000),
  RUNNER_MEMORY_LIMIT_MB: z.coerce.number().int().min(16).max(256).default(64),
  RUNNER_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(4),
  ALLOW_CLIENT_SUBMIT_FALLBACK: z.enum(['true', 'false']).optional().default('false'),
})

const parsed = EnvSchema.safeParse({
  ...process.env,
  MONGODB_URI: process.env.MONGODB_URI || process.env.JSM_TEST_MONGO_URI,
})

if (!parsed.success) {
  const missing = parsed.error.issues.map((e) => e.path.join('.')).join(', ')
  throw new Error(`Invalid environment variables: ${missing}`)
}

export const env = parsed.data
