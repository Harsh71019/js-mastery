import { env } from '../../config/env'
import { HttpContainerExecutionBackend } from './httpContainerBackend'
import { WorkerCodeExecutionBackend } from './workerBackend'
import type {
  CodeExecutionBackend,
  RunnerExecutionResult,
  RunnerRequest,
} from './types'

export * from './types'
export { WorkerCodeExecutionBackend } from './workerBackend'
export { HttpContainerExecutionBackend } from './httpContainerBackend'

const createDefaultBackend = (): CodeExecutionBackend => {
  if (env.RUNNER_BACKEND === 'remote' && env.RUNNER_REMOTE_URL) {
    return new HttpContainerExecutionBackend({
      endpointUrl: env.RUNNER_REMOTE_URL,
      bearerToken: env.RUNNER_REMOTE_TOKEN,
      defaultTimeoutMs: env.RUNNER_TIMEOUT_MS,
    })
  }
  return new WorkerCodeExecutionBackend({
    defaultTimeoutMs: env.RUNNER_TIMEOUT_MS,
    defaultMemoryLimitMb: env.RUNNER_MEMORY_LIMIT_MB,
    maxConcurrency: env.RUNNER_MAX_CONCURRENCY,
  })
}

let activeBackend: CodeExecutionBackend | null = null

const getBackend = (): CodeExecutionBackend => {
  if (!activeBackend) {
    activeBackend = createDefaultBackend()
  }
  return activeBackend
}

export const codeRunnerService = {
  getBackendName: (): string => getBackend().name,
  setBackend: (backend: CodeExecutionBackend): void => {
    activeBackend = backend
  },
  resetBackend: (): void => {
    activeBackend = null
  },
  evaluateCode: (request: RunnerRequest): Promise<RunnerExecutionResult> =>
    getBackend().execute(request),
}
