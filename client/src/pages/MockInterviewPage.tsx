import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MockSetupLobby } from '@/components/mock/MockSetupLobby'
import { MockActiveWorkspace } from '@/components/mock/MockActiveWorkspace'
import { MockScorecardView } from '@/components/mock/MockScorecardView'
import {
  abandonMockSessionApi,
  getMockSessionApi,
  startMockSessionApi,
  useMockSessionsHistory,
} from '@/hooks/useMockSessions'
import type { HydratedMockSession, StartMockSessionRequest } from '@/types/mockSession'

export const MockInterviewPage = (): React.JSX.Element => {
  const { sessionId } = useParams<{ sessionId?: string }>()
  const navigate = useNavigate()
  const { sessions, activeSession, loading, refresh } = useMockSessionsHistory()
  const [prevSessionId, setPrevSessionId] = useState<string | undefined>(sessionId)
  const [currentSession, setCurrentSession] = useState<HydratedMockSession | null>(null)
  const [loadingSession, setLoadingSession] = useState(Boolean(sessionId))
  const [loadError, setLoadError] = useState<string | null>(null)

  if (sessionId !== prevSessionId) {
    setPrevSessionId(sessionId)
    setLoadError(null)
    if (!sessionId) {
      setCurrentSession(null)
      setLoadingSession(false)
    } else if (currentSession?.session.sessionId !== sessionId) {
      setLoadingSession(true)
    }
  }

  useEffect(() => {
    if (!sessionId) return
    let mounted = true
    getMockSessionApi(sessionId)
      .then((hydrated) => {
        if (mounted) setCurrentSession(hydrated)
      })
      .catch((err) => {
        if (mounted) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load mock session')
        }
      })
      .finally(() => {
        if (mounted) setLoadingSession(false)
      })
    return () => {
      mounted = false
    }
  }, [sessionId])

  const handleStartSession = useCallback(
    async (req: StartMockSessionRequest) => {
      const hydrated = await startMockSessionApi(req)
      setCurrentSession(hydrated)
      navigate(`/mock-interview/${encodeURIComponent(hydrated.session.sessionId)}`)
    },
    [navigate],
  )

  const handleResumeActive = useCallback(
    (active: HydratedMockSession) => {
      setCurrentSession(active)
      navigate(`/mock-interview/${encodeURIComponent(active.session.sessionId)}`)
    },
    [navigate],
  )

  const handleAbandonActive = useCallback(
    async (id: string) => {
      const graded = await abandonMockSessionApi(id)
      setCurrentSession(graded)
      await refresh()
      navigate(`/mock-interview/${encodeURIComponent(graded.session.sessionId)}`)
    },
    [navigate, refresh],
  )

  const handleCompleted = useCallback(
    (graded: HydratedMockSession) => {
      setCurrentSession(graded)
      void refresh()
    },
    [refresh],
  )

  const handleOpenScorecard = useCallback(
    (id: string) => {
      navigate(`/mock-interview/${encodeURIComponent(id)}`)
    },
    [navigate],
  )

  const handleBackToLobby = useCallback(() => {
    setCurrentSession(null)
    void refresh()
    navigate('/mock-interview')
  }, [navigate, refresh])

  if (sessionId && loadingSession && !currentSession) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-accent-blue/20 border-t-accent-blue animate-spin" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary font-geist">
            Loading Timed Session...
          </span>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="text-sm text-accent-red">{loadError}</p>
        <button
          type="button"
          onClick={handleBackToLobby}
          className="text-xs font-semibold text-accent-blue hover:underline cursor-pointer"
        >
          Return to Mock Interview Lobby
        </button>
      </div>
    )
  }

  if (currentSession) {
    if (currentSession.session.status === 'active') {
      return (
        <MockActiveWorkspace
          data={currentSession}
          onCompleted={handleCompleted}
        />
      )
    }
    return (
      <MockScorecardView
        data={currentSession}
        onBackToLobby={handleBackToLobby}
        onStartAnother={handleBackToLobby}
      />
    )
  }

  return (
    <MockSetupLobby
      sessions={sessions}
      activeSession={activeSession}
      loading={loading}
      onStartSession={handleStartSession}
      onResumeActive={handleResumeActive}
      onAbandonActive={handleAbandonActive}
      onOpenScorecard={handleOpenScorecard}
    />
  )
}
