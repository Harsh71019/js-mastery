import { useCallback, useEffect, useState } from 'react'
import { fetchWithRetry } from '@/utils/apiClient'
import type {
  CheckpointMockSessionRequest,
  HydratedMockSession,
  MockSession,
  StartMockSessionRequest,
  SubmitMockSessionRequest,
} from '@/types/mockSession'

interface ApiEnvelope<T> {
  success: boolean
  data: T
  error?: string
}

const parseJson = async <T>(res: Response): Promise<T> => {
  const payload = (await res.json()) as ApiEnvelope<T>
  if (!res.ok || !payload.success) {
    throw new Error(payload.error || `Request failed (${res.status})`)
  }
  return payload.data
}

export const startMockSessionApi = async (
  body: StartMockSessionRequest,
): Promise<HydratedMockSession> => {
  const res = await fetchWithRetry('/api/mock-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson<HydratedMockSession>(res)
}

export const getMockSessionApi = async (sessionId: string): Promise<HydratedMockSession> => {
  const res = await fetchWithRetry(`/api/mock-sessions/${encodeURIComponent(sessionId)}`)
  return parseJson<HydratedMockSession>(res)
}

export const getActiveMockSessionApi = async (): Promise<HydratedMockSession | null> => {
  const res = await fetchWithRetry('/api/mock-sessions/active')
  return parseJson<HydratedMockSession | null>(res)
}

export const listMockSessionsApi = async (): Promise<MockSession[]> => {
  const res = await fetchWithRetry('/api/mock-sessions')
  return parseJson<MockSession[]>(res)
}

export const checkpointMockSessionApi = async (
  sessionId: string,
  body: CheckpointMockSessionRequest,
): Promise<MockSession> => {
  const res = await fetchWithRetry(
    `/api/mock-sessions/${encodeURIComponent(sessionId)}/checkpoint`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { retries: 1 },
  )
  return parseJson<MockSession>(res)
}

export const submitMockSessionApi = async (
  sessionId: string,
  body: SubmitMockSessionRequest,
): Promise<HydratedMockSession> => {
  const res = await fetchWithRetry(`/api/mock-sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson<HydratedMockSession>(res)
}

export const abandonMockSessionApi = async (sessionId: string): Promise<HydratedMockSession> => {
  const res = await fetchWithRetry(`/api/mock-sessions/${encodeURIComponent(sessionId)}/abandon`, {
    method: 'POST',
  })
  return parseJson<HydratedMockSession>(res)
}

export const useMockSessionsHistory = () => {
  const [sessions, setSessions] = useState<MockSession[]>([])
  const [activeSession, setActiveSession] = useState<HydratedMockSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, active] = await Promise.all([
        listMockSessionsApi(),
        getActiveMockSessionApi(),
      ])
      setSessions(list)
      setActiveSession(active)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mock sessions')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { sessions, activeSession, loading, error, refresh }
}
