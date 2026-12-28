import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export const TrackerPairing = () => {
  const [status, setStatus] = useState<'checking' | 'paired' | 'unpaired' | 'error' | 'saving'>('checking')
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/tracker', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error()
        const data = await response.json() as { paired: boolean }
        setStatus(data.paired ? 'paired' : 'unpaired')
      })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [])

  return (
    <section className="relative glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex-1 basis-48 min-w-0">
        <h2 className="font-display text-base font-bold text-foreground">Solution tracker</h2>
        <p className="text-xs sm:text-sm text-foreground-muted mt-0.5" role="status">
          {status === 'paired' ? 'Connected. Accepted code goes to your private GitHub archive with an email receipt.'
            : status === 'error' ? 'Could not connect. Check your connection and use a valid, unused code.'
            : status === 'checking' ? 'Checking this browser…'
            : 'Pair this browser to archive accepted code on GitHub and receive email receipts.'}
        </p>
      </div>
      {status !== 'paired' && status !== 'checking' && (
        <form className="flex items-center gap-2 w-full sm:w-auto max-w-full" onSubmit={async event => {
          event.preventDefault()
          const code = String(new FormData(event.currentTarget).get('code')).trim()
          setStatus('saving')
          try {
            const result = await fetch('/api/tracker/pair', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
            })
            const check = result.ok && await fetch('/api/tracker')
            setStatus(check && check.ok && (await check.json()).paired ? 'paired' : 'error')
          } catch {
            setStatus('error')
          }
        }}>
          <Input
            required
            type="password"
            name="code"
            aria-label="One-time pairing code"
            autoComplete="off"
            placeholder="One-time code"
            className="w-full sm:w-44"
          />
          <Button type="submit" variant="primary" size="md" disabled={status === 'saving'} className="shrink-0">
            Pair
          </Button>
        </form>
      )}
    </section>
  )
}
