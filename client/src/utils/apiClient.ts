export interface RetryOptions {
  readonly retries?: number
  readonly baseDelayMs?: number
  readonly timeoutMs?: number
}

const isRetryableStatus = (status: number): boolean =>
  status === 408 || status === 429 || status >= 500

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Resilient fetch wrapper with exponential backoff on transient network / 5xx errors.
 * Never retries 4xx client errors (except 408 / 429) or aborted requests.
 */
export const fetchWithRetry = async (
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: RetryOptions = {},
): Promise<Response> => {
  const retries = options.retries ?? 2
  const baseDelayMs = options.baseDelayMs ?? 400
  const timeoutMs = options.timeoutMs ?? 15000

  let lastError: unknown

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (init.signal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError')
    }

    const controller = new AbortController()
    const onExternalAbort = () => controller.abort()
    init.signal?.addEventListener('abort', onExternalAbort, { once: true })
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(input, { ...init, signal: controller.signal })
      clearTimeout(timer)
      init.signal?.removeEventListener('abort', onExternalAbort)

      if (response.ok || !isRetryableStatus(response.status) || attempt === retries) {
        return response
      }

      const delay = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 150)
      await sleep(delay)
    } catch (error) {
      clearTimeout(timer)
      init.signal?.removeEventListener('abort', onExternalAbort)

      if (init.signal?.aborted) throw error
      lastError = error
      if (attempt === retries) throw lastError

      const delay = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 150)
      await sleep(delay)
    }
  }

  throw lastError ?? new Error('Request failed')
}
