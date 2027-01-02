import {
  type CodeExecutionBackend,
  type RunnerExecutionResult,
  type RunnerRequest,
} from './types'

export interface HttpContainerBackendOptions {
  readonly endpointUrl: string
  readonly bearerToken?: string
  readonly defaultTimeoutMs?: number
}

/**
 * Pluggable remote runner backend that delegates code evaluation to an
 * ephemeral container / microVM execution service over HTTP.
 */
export class HttpContainerExecutionBackend implements CodeExecutionBackend {
  public readonly name = 'remote_container'
  private readonly endpointUrl: string
  private readonly bearerToken?: string
  private readonly defaultTimeoutMs: number

  constructor(options: HttpContainerBackendOptions) {
    this.endpointUrl = options.endpointUrl.replace(/\/+$/, '')
    this.bearerToken = options.bearerToken
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 5000
  }

  public async execute(request: RunnerRequest): Promise<RunnerExecutionResult> {
    const controller = new AbortController()
    const networkTimeoutMs = (request.timeoutMs ?? this.defaultTimeoutMs) + 3000
    const timer = setTimeout(() => controller.abort(), networkTimeoutMs)

    try {
      const response = await fetch(`${this.endpointUrl}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.bearerToken ? { Authorization: `Bearer ${this.bearerToken}` } : {}),
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`Remote code runner failed with status ${response.status}`)
      }

      const payload = (await response.json()) as {
        data?: RunnerExecutionResult
      } & Partial<RunnerExecutionResult>

      const result = payload.data ?? (payload as RunnerExecutionResult)
      if (!result || !Array.isArray(result.results) || typeof result.verdict !== 'string') {
        throw new Error('Remote code runner returned an invalid payload')
      }
      return result
    } finally {
      clearTimeout(timer)
    }
  }
}
