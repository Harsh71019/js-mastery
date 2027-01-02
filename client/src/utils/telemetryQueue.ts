const RETRY_QUEUE_STORAGE_KEY = 'yeetcode:telemetry-retry-queue:v1'
const MAX_QUEUED_SESSIONS = 25

interface QueuedTelemetryEntry {
  readonly sessionId: string
  readonly url: string
  readonly payload: string
  readonly clientRevision: number
  readonly queuedAt: string
}

const canUseStorage = (): boolean =>
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

const readQueue = (): QueuedTelemetryEntry[] => {
  if (!canUseStorage()) return []
  try {
    const raw = window.localStorage.getItem(RETRY_QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is QueuedTelemetryEntry =>
        Boolean(item) &&
        typeof item.sessionId === 'string' &&
        typeof item.url === 'string' &&
        typeof item.payload === 'string' &&
        typeof item.clientRevision === 'number',
    )
  } catch {
    return []
  }
}

const writeQueue = (entries: readonly QueuedTelemetryEntry[]): void => {
  if (!canUseStorage()) return
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(RETRY_QUEUE_STORAGE_KEY)
      return
    }
    const trimmed = entries.slice(-MAX_QUEUED_SESSIONS)
    window.localStorage.setItem(RETRY_QUEUE_STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

/**
 * Enqueues a failed telemetry session payload so offline disconnects or tab closes
 * do not drop first-pass or pre-pass assistance signals. Deduplicates by sessionId,
 * keeping only the highest clientRevision.
 */
export const enqueueTelemetryRetry = (
  sessionId: string,
  url: string,
  payload: string,
  clientRevision: number,
): void => {
  const queue = readQueue()
  const idx = queue.findIndex((e) => e.sessionId === sessionId)
  const entry: QueuedTelemetryEntry = {
    sessionId,
    url,
    payload,
    clientRevision,
    queuedAt: new Date().toISOString(),
  }
  if (idx >= 0) {
    if (clientRevision >= queue[idx]!.clientRevision) {
      queue[idx] = entry
    }
  } else {
    queue.push(entry)
  }
  writeQueue(queue)
}

export const removeTelemetryRetry = (sessionId: string, clientRevision: number): void => {
  const queue = readQueue()
  const next = queue.filter((e) => !(e.sessionId === sessionId && e.clientRevision <= clientRevision))
  if (next.length !== queue.length) writeQueue(next)
}

let isDraining = false

export const drainTelemetryRetryQueue = async (): Promise<void> => {
  if (isDraining || !canUseStorage()) return
  const queue = readQueue()
  if (queue.length === 0) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return

  isDraining = true
  try {
    const remaining: QueuedTelemetryEntry[] = []
    for (const entry of queue) {
      try {
        const res = await fetch(entry.url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: entry.payload,
          keepalive: entry.payload.length < 60_000,
        })
        if (!res.ok && res.status >= 500) {
          remaining.push(entry)
        }
      } catch {
        remaining.push(entry)
      }
    }
    writeQueue(remaining)
  } finally {
    isDraining = false
  }
}
