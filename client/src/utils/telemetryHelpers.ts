export const createTelemetryUuid = (): string => {
  if (typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function') {
    return window.crypto.randomUUID()
  }
  const bytes = window.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

/**
 * Lightweight static detection of JavaScript loop, data-structure, and coding idioms.
 * Strips single-line and multi-line comments before matching to minimize false positives.
 */
export const extractJsIdioms = (code: string): string[] => {
  if (!code || code.trim().length === 0) return []
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')

  const idioms = new Set<string>()

  if (/\bnew\s+Map\b/.test(stripped)) idioms.add('Map')
  if (/\bnew\s+Set\b/.test(stripped)) idioms.add('Set')
  if (/\bfor\s*\(\s*(?:let|const|var)?[^;]*;[^;]*;/.test(stripped)) idioms.add('for-loop')
  if (/\bfor\s*\(\s*(?:let|const|var)\s+[^)]+\bof\b/.test(stripped)) idioms.add('for-of')
  if (/\bfor\s*\(\s*(?:let|const|var)\s+[^)]+\bin\b/.test(stripped)) idioms.add('for-in')
  if (/\bwhile\s*\(/.test(stripped)) idioms.add('while-loop')
  if (/\.(map|filter|reduce|forEach|some|every|flatMap)\s*\(/.test(stripped)) idioms.add('array-hof')
  if (/\.sort\s*\(/.test(stripped)) idioms.add('array-sort')
  if (/\.(push|pop)\s*\(/.test(stripped)) idioms.add('stack-ops')
  if (/\.(shift|unshift)\s*\(/.test(stripped)) idioms.add('queue-ops')
  if (/\bObject\.(keys|values|entries|fromEntries)\b/.test(stripped)) idioms.add('object-utils')
  if (/\b(?:left|right|lo|hi|start|end)\b[\s\S]{0,120}\b(?:left|right|lo|hi|start|end)\b/.test(stripped) && /\bwhile\s*\(/.test(stripped)) {
    idioms.add('two-pointer')
  }
  if (/(?:<<|>>|>>>|\^=|&=|\|=|\s&\s|\s\^\s)/.test(stripped)) idioms.add('bitwise')
  if (/\/[^/\n]+\/[gimsuy]*/.test(stripped) || /\bnew\s+RegExp\b/.test(stripped)) idioms.add('regex')
  if (/\bconsole\.(log|debug|warn|table)\s*\(/.test(stripped)) idioms.add('console-log-left')

  // Detect simple self-recursion on named function declarations
  const fnMatch = stripped.match(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/)
  if (fnMatch?.[1]) {
    const fnName = fnMatch[1]
    const bodyStart = stripped.indexOf('{', fnMatch.index ?? 0)
    if (bodyStart !== -1) {
      const body = stripped.slice(bodyStart + 1)
      const callRe = new RegExp(`\\b${fnName}\\s*\\(`)
      if (callRe.test(body)) idioms.add('recursion')
    }
  }

  return Array.from(idioms)
}
