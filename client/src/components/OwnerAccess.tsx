import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Repeat2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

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
  const initialDeepLinkRef = useRef<string>(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  )
  const isBranchbookLink =
    new URLSearchParams(window.location.search).get('source')?.toLowerCase() === 'branchbook'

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
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
      if (initialDeepLinkRef.current && current !== initialDeepLinkRef.current) {
        window.history.replaceState(null, '', initialDeepLinkRef.current)
      }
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
    <main className="grid min-h-dvh place-items-center bg-surface p-6 text-foreground">
      <section className="glass-card w-full max-w-sm space-y-5 rounded-3xl p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-full border border-line-strong bg-surface-elevated text-accent shadow-glow-sm">
            <Repeat2 size={16} />
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight">Sign in to YeetCode</h1>
        </div>
        {isBranchbookLink && (
          <p className="rounded-xl border border-accent/25 bg-accent/10 px-3 py-2 text-xs text-foreground-muted">
            Sign in to open your Branchbook link
          </p>
        )}
        {!window.isSecureContext && <p className="text-sm text-foreground-muted">Open YeetCode over HTTPS to sign in securely.</p>}
        {window.isSecureContext && status?.configured && (
          <form className="space-y-4" onSubmit={signIn}>
            <div className="space-y-1.5">
              <label className="block font-geist text-[11px] font-semibold uppercase tracking-wider text-foreground-muted" htmlFor="email">Email</label>
              <Input
                id="email"
                className="w-full"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block font-geist text-[11px] font-semibold uppercase tracking-wider text-foreground-muted" htmlFor="password">Password</label>
              <Input
                id="password"
                className="w-full"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" size="md" className="w-full" isLoading={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        )}
        {status?.configured === false && <p className="text-sm text-foreground-muted">Sign-in is not configured on the server.</p>}
        {!status && !error && <p role="status" className="text-sm text-foreground-muted">Checking session…</p>}
        {error && <p role="alert" className="rounded-2xl border border-accent-red/25 bg-accent-red/10 px-3.5 py-2.5 text-xs text-accent-red">{error}</p>}
      </section>
    </main>
  )
}
