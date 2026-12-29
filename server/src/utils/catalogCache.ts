interface CacheEntry<T> {
  value: T
  expiresAt: number
}

export const CATALOG_CACHE_TTL_MS = 60 * 1000

const cache = new Map<string, CacheEntry<unknown>>()

export const getOrLoadCatalogCache = async <T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs: number = CATALOG_CACHE_TTL_MS,
): Promise<T> => {
  const now = Date.now()
  const existing = cache.get(key)
  if (existing && existing.expiresAt > now) {
    return existing.value as T
  }

  const value = await loader()
  cache.set(key, { value, expiresAt: now + ttlMs })
  return value
}

export const invalidateCatalogCache = (): void => {
  cache.clear()
}

export const getCatalogCacheSize = (): number => cache.size
