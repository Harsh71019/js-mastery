export const CORE_COMPLEXITY_OPTIONS = [
  'O(1)',
  'O(log n)',
  'O(n)',
  'O(n log n)',
  'O(n^2)',
  'O(n^3)',
  'O(2^n)',
  'O(n!)',
] as const

export const EXTENDED_COMPLEXITY_OPTIONS = [
  ...CORE_COMPLEXITY_OPTIONS,
  'O(sqrt(n))',
  'O(n + m)',
  'O(m * n)',
  'O(V + E)',
  'O(n * k)',
  'O(n log k)',
  'O(h)',
] as const

export type ComplexityStatus = 'correct' | 'suboptimal' | 'incorrect'

export interface ComplexityGradeResult {
  selectedTime: string
  selectedSpace: string
  optimalTime: string
  optimalSpace: string
  timeStatus: ComplexityStatus
  spaceStatus: ComplexityStatus
  timeCorrect: boolean
  spaceCorrect: boolean
  bothCorrect: boolean
  explanation: string
}

const COMPLEXITY_RANKS: Record<string, number> = {
  'o(1)': 1,
  'o(log n)': 2,
  'o(h)': 2.5,
  'o(sqrt(n))': 2.5,
  'o(n)': 3,
  'o(n + m)': 3,
  'o(v + e)': 3,
  'o(n log k)': 3.5,
  'o(n log n)': 4,
  'o(n * k)': 4.5,
  'o(m * n)': 5,
  'o(n * m)': 5,
  'o(n^2)': 5,
  'o(n^3)': 6,
  'o(2^n)': 7,
  'o(n!)': 8,
}

const CANONICAL_DISPLAY: Record<string, string> = {
  'o(1)': 'O(1)',
  'o(log n)': 'O(log n)',
  'o(h)': 'O(h)',
  'o(sqrt(n))': 'O(sqrt(n))',
  'o(n)': 'O(n)',
  'o(n + m)': 'O(n + m)',
  'o(v + e)': 'O(V + E)',
  'o(n log k)': 'O(n log k)',
  'o(n log n)': 'O(n log n)',
  'o(n * k)': 'O(n * k)',
  'o(m * n)': 'O(m * n)',
  'o(n * m)': 'O(m * n)',
  'o(n^2)': 'O(n^2)',
  'o(n^3)': 'O(n^3)',
  'o(2^n)': 'O(2^n)',
  'o(n!)': 'O(n!)',
}

/**
 * Normalizes common Big-O notations into a canonical lowercase key for comparison.
 */
export const normalizeComplexityKey = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/ⁿ/g, '^n')
    .replace(/[×·]/g, '*')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .toLowerCase()
    .replace(/^o\(/, 'o(')
    .replace(/\s*\*\s*/g, ' * ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/n\s*\*\s*log\s*n/g, 'n log n')
    .replace(/n\s*log\s*n/g, 'n log n')
    .replace(/n\s*\*\s*log\s*k/g, 'n log k')
    .replace(/log\s*\(\s*n\s*\)/g, 'log n')

  return cleaned
}

export const canonicalizeComplexity = (raw: string): string => {
  const key = normalizeComplexityKey(raw)
  return CANONICAL_DISPLAY[key] ?? raw.trim()
}

export const isValidBigOString = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return /^O\(.+\)$/i.test(trimmed) && trimmed.length <= 64
}

export const getComplexityRank = (raw: string): number | null => {
  const key = normalizeComplexityKey(raw)
  return key in COMPLEXITY_RANKS ? COMPLEXITY_RANKS[key]! : null
}

export const compareComplexity = (selected: string, optimal: string): ComplexityStatus => {
  const selectedKey = normalizeComplexityKey(selected)
  const optimalKey = normalizeComplexityKey(optimal)

  if (selectedKey === optimalKey) return 'correct'
  // Treat O(n * m) and O(m * n) as equivalent
  if (
    (selectedKey === 'o(m * n)' && optimalKey === 'o(n * m)') ||
    (selectedKey === 'o(n * m)' && optimalKey === 'o(m * n)')
  ) {
    return 'correct'
  }

  const selectedRank = getComplexityRank(selected)
  const optimalRank = getComplexityRank(optimal)

  if (selectedRank !== null && optimalRank !== null && selectedRank > optimalRank) {
    return 'suboptimal'
  }

  return 'incorrect'
}

export const gradeComplexity = (input: {
  selectedTime: string
  selectedSpace: string
  optimalTime: string
  optimalSpace: string
  explanation?: string
}): ComplexityGradeResult => {
  const selectedTime = canonicalizeComplexity(input.selectedTime)
  const selectedSpace = canonicalizeComplexity(input.selectedSpace)
  const optimalTime = canonicalizeComplexity(input.optimalTime)
  const optimalSpace = canonicalizeComplexity(input.optimalSpace)

  const timeStatus = compareComplexity(selectedTime, optimalTime)
  const spaceStatus = compareComplexity(selectedSpace, optimalSpace)
  const timeCorrect = timeStatus === 'correct'
  const spaceCorrect = spaceStatus === 'correct'

  const fallbackExplanation = `Optimal bounds are ${optimalTime} time and ${optimalSpace} space.`

  return {
    selectedTime,
    selectedSpace,
    optimalTime,
    optimalSpace,
    timeStatus,
    spaceStatus,
    timeCorrect,
    spaceCorrect,
    bothCorrect: timeCorrect && spaceCorrect,
    explanation: input.explanation?.trim() || fallbackExplanation,
  }
}
