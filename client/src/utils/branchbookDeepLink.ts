export const DEFAULT_BRANCHBOOK_ALLOWED_RETURN_ORIGINS: readonly string[] = [
  'https://branchbook.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]

export interface BranchbookReturnValid {
  readonly valid: true
  readonly href: string
  readonly kind: 'relative' | 'origin'
  readonly origin?: string
}

export interface BranchbookReturnInvalid {
  readonly valid: false
  readonly reason: string
}

export type BranchbookReturnValidationResult =
  | BranchbookReturnValid
  | BranchbookReturnInvalid

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/
const LEADING_SCHEME_TRICK_REGEX = /^\/[a-zA-Z][a-zA-Z0-9+.-]*:/

const normalizeAllowedOrigins = (
  extraOrigins?: string | readonly string[],
): Set<string> => {
  const sources: string[] = [...DEFAULT_BRANCHBOOK_ALLOWED_RETURN_ORIGINS]

  const configured =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_BRANCHBOOK_ALLOWED_RETURN_ORIGINS === 'string'
      ? import.meta.env.VITE_BRANCHBOOK_ALLOWED_RETURN_ORIGINS
      : undefined

  if (configured) {
    for (const entry of configured.split(',')) {
      const trimmed = entry.trim()
      if (trimmed) sources.push(trimmed)
    }
  }

  if (typeof extraOrigins === 'string') {
    for (const entry of extraOrigins.split(',')) {
      const trimmed = entry.trim()
      if (trimmed) sources.push(trimmed)
    }
  } else if (Array.isArray(extraOrigins)) {
    for (const entry of extraOrigins) {
      if (typeof entry === 'string' && entry.trim()) {
        sources.push(entry.trim())
      }
    }
  }

  const normalized = new Set<string>()
  for (const candidate of sources) {
    try {
      const parsed = new URL(candidate)
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        !parsed.username &&
        !parsed.password
      ) {
        normalized.add(parsed.origin)
      }
    } catch {
      // Ignore malformed origin config entries.
    }
  }
  return normalized
}

export const validateBranchbookReturnRoute = (
  rawReturnTo: string | null | undefined,
  allowedOrigins?: string | readonly string[],
): BranchbookReturnValidationResult => {
  if (typeof rawReturnTo !== 'string') {
    return { valid: false, reason: 'returnTo must be a string' }
  }
  if (rawReturnTo.length === 0) {
    return { valid: false, reason: 'returnTo must not be empty' }
  }
  if (rawReturnTo.length > 1024) {
    return { valid: false, reason: 'returnTo exceeds maximum length' }
  }
  if (rawReturnTo !== rawReturnTo.trim()) {
    return { valid: false, reason: 'returnTo must not contain leading or trailing whitespace' }
  }
  if (CONTROL_CHAR_REGEX.test(rawReturnTo)) {
    return { valid: false, reason: 'returnTo must not contain control characters' }
  }
  if (rawReturnTo.includes('\\')) {
    return { valid: false, reason: 'returnTo must not contain backslashes' }
  }

  if (rawReturnTo.startsWith('/')) {
    if (rawReturnTo.startsWith('//')) {
      return { valid: false, reason: 'protocol-relative redirects are forbidden' }
    }
    if (LEADING_SCHEME_TRICK_REGEX.test(rawReturnTo)) {
      return { valid: false, reason: 'scheme-prefixed relative paths are forbidden' }
    }
    return {
      valid: true,
      href: rawReturnTo,
      kind: 'relative',
    }
  }

  let parsed: URL
  try {
    parsed = new URL(rawReturnTo)
  } catch {
    return { valid: false, reason: 'returnTo must be a relative path or allowlisted HTTP(S) URL' }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: `disallowed protocol "${parsed.protocol}"` }
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'credentialed URLs are forbidden' }
  }

  const allowlist = normalizeAllowedOrigins(allowedOrigins)
  if (!allowlist.has(parsed.origin)) {
    return { valid: false, reason: `origin "${parsed.origin}" is not allowlisted` }
  }

  return {
    valid: true,
    href: parsed.href,
    kind: 'origin',
    origin: parsed.origin,
  }
}

export interface BranchbookDeepLinkContext {
  readonly isFromBranchbook: boolean
  readonly validReturnTo: BranchbookReturnValid | null
  readonly rawReturnTo: string | null
}

export const getBranchbookContext = (search: string): BranchbookDeepLinkContext => {
  const params = new URLSearchParams(search)
  const source = params.get('source')?.toLowerCase()
  const isFromBranchbook = source === 'branchbook'
  const rawReturnTo = params.get('returnTo')
  if (!isFromBranchbook || !rawReturnTo) {
    return { isFromBranchbook, validReturnTo: null, rawReturnTo }
  }
  const check = validateBranchbookReturnRoute(rawReturnTo)
  return {
    isFromBranchbook,
    validReturnTo: check.valid ? check : null,
    rawReturnTo,
  }
}

export const appendBranchbookParams = (
  targetPath: string,
  currentSearch: string,
  extraParams?: Record<string, string | undefined>,
): string => {
  const [pathname, existingQuery = ''] = targetPath.split('?')
  const params = new URLSearchParams(existingQuery)

  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) params.set(k, v)
    }
  }

  const ctx = getBranchbookContext(currentSearch)
  if (ctx.isFromBranchbook) {
    params.set('source', 'branchbook')
    if (ctx.validReturnTo) {
      params.set('returnTo', ctx.validReturnTo.href)
    }
  }

  const serialized = params.toString()
  return serialized ? `${pathname}?${serialized}` : pathname
}
