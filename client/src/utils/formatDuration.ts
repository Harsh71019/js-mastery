/**
 * Formats a solve duration in milliseconds into a compact human-readable string
 * (e.g. "42s", "2m 14s", "1h 05m").
 */
export const formatSolveDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return '0s'
  const totalSeconds = Math.max(1, Math.round(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const mins = Math.floor((totalSeconds % 3600) / 60)
  const secs = totalSeconds % 60

  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`
  }
  return `${secs}s`
}

/**
 * Formats a signed solve-duration delta in milliseconds (e.g. "-38s", "+1m 12s", "0s").
 */
export const formatDurationDelta = (deltaMs: number): string => {
  if (!Number.isFinite(deltaMs)) return '0s'
  const absSeconds = Math.round(Math.abs(deltaMs) / 1000)
  if (absSeconds === 0) return '0s'
  const sign = deltaMs < 0 ? '-' : '+'
  const mins = Math.floor(absSeconds / 60)
  const secs = absSeconds % 60
  if (mins > 0) {
    return `${sign}${mins}m ${String(secs).padStart(2, '0')}s`
  }
  return `${sign}${secs}s`
}
