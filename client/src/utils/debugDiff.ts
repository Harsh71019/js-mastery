export interface DebugDiffStats {
  readonly addedLines: number
  readonly removedLines: number
  readonly changedLines: number
  readonly isModified: boolean
}

const normalizeLines = (code: string): string[] =>
  code.replace(/\r\n/g, '\n').split('\n')

/**
 * Computes line-level diff counts between original buggy starter code and current code
 * using Longest Common Subsequence (LCS) so single-line insertions/deletions don't
 * inflate the diff count for shifted lines below.
 */
export const computeLineDiffStats = (
  originalCode: string,
  currentCode: string,
): DebugDiffStats => {
  if (originalCode === currentCode) {
    return { addedLines: 0, removedLines: 0, changedLines: 0, isModified: false }
  }

  const a = normalizeLines(originalCode)
  const b = normalizeLines(currentCode)
  const m = a.length
  const n = b.length

  // Guard against unusually large pasted files with a fast positional fallback
  if (m * n > 400_000) {
    const maxLen = Math.max(m, n)
    let diff = 0
    for (let i = 0; i < maxLen; i++) {
      if (a[i] !== b[i]) diff++
    }
    const addedLines = Math.max(0, n - m)
    const removedLines = Math.max(0, m - n)
    return {
      addedLines,
      removedLines,
      changedLines: diff,
      isModified: diff > 0,
    }
  }

  const prev = new Uint32Array(n + 1)
  const curr = new Uint32Array(n + 1)

  for (let i = 1; i <= m; i++) {
    const lineA = a[i - 1]
    for (let j = 1; j <= n; j++) {
      if (lineA === b[j - 1]) {
        curr[j] = (prev[j - 1] ?? 0) + 1
      } else {
        const up = prev[j] ?? 0
        const left = curr[j - 1] ?? 0
        curr[j] = up >= left ? up : left
      }
    }
    prev.set(curr)
    curr.fill(0)
  }

  const lcsLength = prev[n] ?? 0
  const removedLines = m - lcsLength
  const addedLines = n - lcsLength
  const changedLines = Math.max(addedLines, removedLines)

  return {
    addedLines,
    removedLines,
    changedLines,
    isModified: addedLines > 0 || removedLines > 0,
  }
}
