import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

interface SessionStatus {
  authenticated: boolean
  configured: boolean
}

export function OwnerAccess({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
        body: JSON.stringify({ email, password }),
      })
      if (response.status === 401) {
        const { remaining } = await response.json()
        setError(`Incorrect email or password. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`)
        return
      }
      if (response.status === 429) {
        const minutes = Math.ceil(Number(response.headers.get('Retry-After')) / 60)
        setError(`Too many attempts. Try again in ${minutes || 15} min.`)
        return
      }
      if (!response.ok) throw new Error('Sign-in unavailable')
      setStatus(await response.json() as SessionStatus)
      setPassword('')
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
        <h1 className="text-xl font-semibold">Sign in to YeetCode</h1>
        {!window.isSecureContext && <p>Open YeetCode over HTTPS to sign in securely.</p>}
        {window.isSecureContext && status?.configured && (
          <form className="space-y-3" onSubmit={signIn}>
            <label className="block text-sm" htmlFor="email">Email</label>
            <input id="email" className="w-full rounded-md border border-border-default bg-bg-primary px-3 py-2"
              type="email" autoComplete="username" required value={email}
              onChange={event => setEmail(event.target.value)} />
            <label className="block text-sm" htmlFor="password">Password</label>
            <input id="password" className="w-full rounded-md border border-border-default bg-bg-primary px-3 py-2"
              type="password" autoComplete="current-password" required value={password}
              onChange={event => setPassword(event.target.value)} />
            <button className="rounded-md bg-accent-blue px-4 py-2 font-medium text-white" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
        {status?.configured === false && <p>Sign-in is not configured on the server.</p>}
        {!status && !error && <p role="status">Checking session…</p>}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  )
}
