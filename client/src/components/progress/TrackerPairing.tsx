import { useEffect, useState } from 'react'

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
    <section className="relative glass-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex-1 basis-48 min-w-0">
        <h2 className="text-base font-semibold">Solution tracker</h2>
        <p className="text-sm text-text-secondary" role="status">
          {status === 'paired' ? 'Connected. Accepted code goes to your private GitHub archive with an email receipt.'
            : status === 'error' ? 'Could not connect. Check your connection and use a valid, unused code.'
            : status === 'checking' ? 'Checking this browser…'
            : 'Pair this browser to archive accepted code on GitHub and receive email receipts.'}
        </p>
      </div>
      {status !== 'paired' && status !== 'checking' && (
        <form className="flex gap-2 w-full sm:w-auto max-w-full" onSubmit={async event => {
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
          <input required type="password" name="code" aria-label="One-time pairing code" autoComplete="off"
            placeholder="One-time code" className="min-w-0 flex-1 sm:w-44 px-3 py-2 rounded-lg bg-black border border-white/20" />
          <button disabled={status === 'saving'} className="min-h-11 shrink-0 rounded-lg bg-accent-blue text-white px-4 py-2">Pair</button>
        </form>
      )}
    </section>
  )
}
