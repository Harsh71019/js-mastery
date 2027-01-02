import { Worker } from 'node:worker_threads'
import { WORKER_SCRIPT_SOURCE } from './workerScript'
import {
  deriveUiVerdict,
  extractErrorType,
  toServerVerdict,
  type CodeExecutionBackend,
  type RunnerExecutionResult,
  type RunnerRequest,
  type RunnerTestResult,
  type UiVerdict,
} from './types'

export interface WorkerBackendOptions {
  readonly defaultTimeoutMs: number
  readonly defaultMemoryLimitMb: number
  readonly maxConcurrency: number
}

interface WorkerSuccessMessage {
  type: 'results'
  results: RunnerTestResult[]
  executionTimeMs: number
  cpuTimeMs: number
  memoryBytes: number
  memoryUsageMb: number
  memoryExceeded: boolean
}

interface WorkerFatalMessage {
  type: 'fatal'
  error: string
}

type WorkerMessage = WorkerSuccessMessage | WorkerFatalMessage

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val))

const buildSummary = (
  results: readonly RunnerTestResult[],
  timedOut: boolean,
  memoryExceeded: boolean,
  executionTimeMs: number,
  cpuTimeMs: number,
  memoryBytes: number,
  memoryUsageMb: number,
): RunnerExecutionResult => {
  const verdict: UiVerdict = deriveUiVerdict(results, timedOut, memoryExceeded)
  const serverVerdict = toServerVerdict(verdict)
  const passedTests = results.filter((r) => r.passed).length
  const totalTests = results.length
  let hiddenTestsTotal = 0
  let hiddenTestsPassed = 0
  for (const r of results) {
    if (r.hidden) {
      hiddenTestsTotal++
      if (r.passed) hiddenTestsPassed++
    }
  }
  const firstFailedIdx = results.findIndex((r) => !r.passed)
  const firstError = results.find((r) => r.error)?.error ?? undefined

  return {
    results,
    timedOut,
    memoryExceeded,
    executionTimeMs,
    cpuTimeMs,
    memoryBytes,
    memoryUsageMb,
    verdict,
    serverVerdict,
    passedTests,
    totalTests,
    hiddenTestsPassed,
    hiddenTestsTotal,
    firstFailedTestIndex: firstFailedIdx >= 0 ? firstFailedIdx : null,
    errorType: extractErrorType(verdict, results),
    errorMessage: firstError ? firstError.slice(0, 500) : undefined,
  }
}

const isOomError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; message?: string }
  if (e.code === 'ERR_WORKER_OUT_OF_MEMORY') return true
  const msg = (e.message ?? '').toLowerCase()
  return (
    msg.includes('out of memory') ||
    msg.includes('heap limit') ||
    msg.includes('allocation failed')
  )
}

export class WorkerCodeExecutionBackend implements CodeExecutionBackend {
  public readonly name = 'worker_threads'
  private readonly defaultTimeoutMs: number
  private readonly defaultMemoryLimitMb: number
  private readonly maxConcurrency: number
  private activeCount = 0
  private readonly queue: Array<() => void> = []

  constructor(options: Partial<WorkerBackendOptions> = {}) {
    this.defaultTimeoutMs = clamp(options.defaultTimeoutMs ?? 5000, 250, 15000)
    this.defaultMemoryLimitMb = clamp(options.defaultMemoryLimitMb ?? 64, 16, 256)
    this.maxConcurrency = clamp(options.maxConcurrency ?? 4, 1, 16)
  }

  private acquireSlot(): Promise<void> {
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      this.queue.push(() => {
        this.activeCount++
        resolve()
      })
    })
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1)
    const next = this.queue.shift()
    if (next) next()
  }

  public async execute(request: RunnerRequest): Promise<RunnerExecutionResult> {
    await this.acquireSlot()
    try {
      return await this.runInWorker(request)
    } finally {
      this.releaseSlot()
    }
  }

  private runInWorker(request: RunnerRequest): Promise<RunnerExecutionResult> {
    const timeoutMs = clamp(request.timeoutMs ?? this.defaultTimeoutMs, 250, 15000)
    const memoryLimitMb = clamp(request.memoryLimitMb ?? this.defaultMemoryLimitMb, 16, 256)
    const tests = request.tests

    return new Promise<RunnerExecutionResult>((resolve) => {
      let settled = false
      let timer: ReturnType<typeof setTimeout> | null = null
      const startedAt = Date.now()

      const worker = new Worker(WORKER_SCRIPT_SOURCE, {
        eval: true,
        env: {},
        workerData: {
          code: request.code,
          functionName: request.functionName,
          tests,
          testRunnerWrapper: request.testRunnerWrapper,
          timeoutMs,
        },
        resourceLimits: {
          maxOldGenerationSizeMb: memoryLimitMb,
          maxYoungGenerationSizeMb: Math.min(16, Math.max(8, Math.floor(memoryLimitMb / 4))),
          codeRangeSizeMb: 16,
          stackSizeMb: 4,
        },
      })

      const cleanup = (): void => {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }

      const settle = (result: RunnerExecutionResult): void => {
        if (settled) return
        settled = true
        cleanup()
        void worker.terminate().catch(() => undefined)
        resolve(result)
      }

      const failAll = (
        error: string,
        opts: { timedOut?: boolean; memoryExceeded?: boolean },
      ): RunnerExecutionResult => {
        const elapsed = Math.max(1, Date.now() - startedAt)
        const failedResults: RunnerTestResult[] = tests.map((t) => ({
          input: t.input,
          expected: t.expected,
          actual: null,
          passed: false,
          error,
          durationMs: opts.timedOut ? timeoutMs : elapsed,
          memoryBytes: 0,
          logs: [],
          hidden: Boolean(t.hidden),
          ...(t.label ? { label: t.label } : {}),
        }))
        return buildSummary(
          failedResults,
          Boolean(opts.timedOut),
          Boolean(opts.memoryExceeded),
          opts.timedOut ? timeoutMs : elapsed,
          opts.timedOut ? timeoutMs : elapsed,
          opts.memoryExceeded ? memoryLimitMb * 1024 * 1024 : 0,
          opts.memoryExceeded ? memoryLimitMb : 0,
        )
      }

      timer = setTimeout(() => {
        settle(
          failAll('Execution timed out — check for an infinite loop', {
            timedOut: true,
          }),
        )
      }, timeoutMs)

      worker.on('message', (msg: WorkerMessage) => {
        if (msg.type === 'fatal') {
          const oom = msg.error.toLowerCase().includes('memory') || msg.error.toLowerCase().includes('heap')
          settle(failAll(msg.error || 'Worker execution failed', { memoryExceeded: oom }))
          return
        }
        if (msg.type === 'results') {
          settle(
            buildSummary(
              msg.results,
              false,
              Boolean(msg.memoryExceeded),
              msg.executionTimeMs,
              msg.cpuTimeMs,
              msg.memoryBytes,
              msg.memoryUsageMb,
            ),
          )
        }
      })

      worker.on('error', (err) => {
        if (isOomError(err)) {
          settle(
            failAll(`Memory limit exceeded (${memoryLimitMb} MB cap)`, {
              memoryExceeded: true,
            }),
          )
          return
        }
        const message = err instanceof Error ? err.message : String(err)
        settle(failAll(message || 'Worker execution error', {}))
      })

      worker.on('exit', (exitCode) => {
        if (!settled) {
          settle(
            failAll(
              exitCode === 0
                ? 'Execution ended without returning results'
                : `Worker exited unexpectedly (code ${exitCode})`,
              {},
            ),
          )
        }
      })
    })
  }
}
