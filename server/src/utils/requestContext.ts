import { AsyncLocalStorage } from 'node:async_hooks'
import { AppError } from '../middleware/AppError'

export const DEFAULT_QUERY_MAX_TIME_MS = 10_000
export const AGGREGATION_MAX_TIME_MS = 15_000

export interface RequestContext {
  signal: AbortSignal
  deadlineMs: number
}

export class RequestAbortedError extends AppError {
  constructor(message = 'Request aborted or timed out') {
    super(503, message)
    this.name = 'RequestAbortedError'
  }
}

const storage = new AsyncLocalStorage<RequestContext>()

export const runWithRequestContext = <T>(context: RequestContext, fn: () => T): T =>
  storage.run(context, fn)

export const getRequestContext = (): RequestContext | undefined => storage.getStore()

export const getRequestAbortSignal = (): AbortSignal | undefined => storage.getStore()?.signal

export const throwIfAborted = (signal?: AbortSignal): void => {
  const activeSignal = signal ?? storage.getStore()?.signal
  if (activeSignal?.aborted) {
    const reason = activeSignal.reason
    const message = reason instanceof Error ? reason.message : 'Request aborted or timed out'
    throw new RequestAbortedError(message)
  }
}

export const getEffectiveMaxTimeMS = (
  defaultMs: number = DEFAULT_QUERY_MAX_TIME_MS,
  signal?: AbortSignal,
): number => {
  throwIfAborted(signal)
  const ctx = storage.getStore()
  if (!ctx) return defaultMs
  const remaining = ctx.deadlineMs - Date.now()
  if (remaining <= 0) {
    throw new RequestAbortedError('Request timeout')
  }
  return Math.max(100, Math.min(defaultMs, remaining))
}

const hasMaxTimeMS = (value: unknown): value is { maxTimeMS: (ms: number) => unknown } =>
  Boolean(value && typeof value === 'object' && typeof (value as { maxTimeMS?: unknown }).maxTimeMS === 'function')

const hasOption = (value: unknown): value is { option: (opt: { maxTimeMS: number }) => unknown } =>
  Boolean(value && typeof value === 'object' && typeof (value as { option?: unknown }).option === 'function')

export const withMaxTime = <T>(
  query: T,
  defaultMs: number = DEFAULT_QUERY_MAX_TIME_MS,
  signal?: AbortSignal,
): T => {
  const maxTimeMS = getEffectiveMaxTimeMS(defaultMs, signal)
  if (hasMaxTimeMS(query)) {
    query.maxTimeMS(maxTimeMS)
  }
  return query
}

export const withAggregateMaxTime = <T>(
  aggregate: T,
  defaultMs: number = AGGREGATION_MAX_TIME_MS,
  signal?: AbortSignal,
): T => {
  const maxTimeMS = getEffectiveMaxTimeMS(defaultMs, signal)
  if (hasOption(aggregate)) {
    aggregate.option({ maxTimeMS })
  }
  return aggregate
}

export const runAbortable = async <T>(
  operation: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> => {
  const activeSignal = signal ?? storage.getStore()?.signal
  throwIfAborted(activeSignal)
  if (!activeSignal) return operation()

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      const reason = activeSignal.reason
      const message = reason instanceof Error ? reason.message : 'Request aborted or timed out'
      reject(new RequestAbortedError(message))
    }
    activeSignal.addEventListener('abort', onAbort, { once: true })

    operation().then(
      (result) => {
        activeSignal.removeEventListener('abort', onAbort)
        resolve(result)
      },
      (err) => {
        activeSignal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}
