import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

interface SessionStatus {
  authenticated: boolean
  configured: boolean
}

export function OwnerAccess({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>()
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/owner-session', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Status unavailable')
        setStatus(await response.json() as SessionStatus)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not reach the server. Reload to try again.')
      })
    return () => controller.abort()
  }, [])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const response = await fetch('/api/owner-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (response.status === 401) {
        setError('Invalid owner token.')
        return
      }
      if (!response.ok) throw new Error('Sign-in unavailable')
      setStatus(await response.json() as SessionStatus)
      setToken('')
    } catch {
      setError('Could not sign in. Try again.')
    } finally {
      setPending(false)
    }
  }

  if (status?.authenticated) return children

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section className="w-full max-w-sm space-y-4 rounded-xl border border-border-default bg-bg-secondary p-6">
        <h1 className="text-xl font-semibold">JS Mastery sign-in</h1>
        {status?.configured && (
          <form className="space-y-3" onSubmit={signIn}>
            <label className="block text-sm" htmlFor="owner-token">Owner token</label>
            <input id="owner-token" className="w-full rounded-md border border-border-default bg-bg-primary px-3 py-2"
              type="password" autoComplete="current-password" required value={token}
              onChange={event => setToken(event.target.value)} />
            <button className="rounded-md bg-accent-blue px-4 py-2 font-medium text-white" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
        {status?.configured === false && <p>Owner access is not configured on the server.</p>}
        {!status && !error && <p role="status">Checking session…</p>}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  )
}
