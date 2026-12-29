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

export type ComplexityStatus = 'correct' | 'suboptimal' | 'incorrect'

export interface ComplexityGradeResult {
  readonly selectedTime: string
  readonly selectedSpace: string
  readonly optimalTime: string
  readonly optimalSpace: string
  readonly timeStatus: ComplexityStatus
  readonly spaceStatus: ComplexityStatus
  readonly timeCorrect: boolean
  readonly spaceCorrect: boolean
  readonly bothCorrect: boolean
  readonly explanation: string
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

const MULTI_VAR_PAIRINGS: Record<string, readonly string[]> = {
  'O(m * n)': ['O(n + m)', 'O(m * n)'],
  'O(n * m)': ['O(n + m)', 'O(m * n)'],
  'O(n + m)': ['O(n + m)', 'O(m * n)'],
  'O(V + E)': ['O(V + E)', 'O(m * n)'],
  'O(h)': ['O(h)', 'O(log n)'],
  'O(n log k)': ['O(n log k)', 'O(n * k)'],
  'O(n * k)': ['O(n log k)', 'O(n * k)'],
  'O(log k)': ['O(log k)', 'O(h)'],
}

export const formatComplexityDisplay = (raw: string): string =>
  raw
    .replace(/\^2/g, '²')
    .replace(/\^3/g, '³')
    .replace(/\^n/g, 'ⁿ')
    .replace(/\*/g, '·')

export const normalizeComplexityKey = (raw: string): string =>
  raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/ⁿ/g, '^n')
    .replace(/[×·]/g, '*')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .toLowerCase()
    .replace(/\s*\*\s*/g, ' * ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/n\s*\*\s*log\s*n/g, 'n log n')
    .replace(/n\s*log\s*n/g, 'n log n')
    .replace(/log\s*\(\s*n\s*\)/g, 'log n')

export const buildComplexityOptions = (
  optimalTime?: string,
  optimalSpace?: string,
): readonly string[] => {
  const options: string[] = [...CORE_COMPLEXITY_OPTIONS]
  const seen = new Set(options.map(normalizeComplexityKey))

  const maybeAdd = (value?: string) => {
    if (!value) return
    const trimmed = value.trim()
    if (!trimmed) return
    const key = normalizeComplexityKey(trimmed)
    if (!seen.has(key)) {
      const pair = MULTI_VAR_PAIRINGS[trimmed] ?? [trimmed]
      for (const candidate of pair) {
        const cKey = normalizeComplexityKey(candidate)
        if (!seen.has(cKey)) {
          options.push(candidate)
          seen.add(cKey)
        }
      }
    }
  }

  maybeAdd(optimalTime)
  maybeAdd(optimalSpace)
  return options
}

export const compareComplexityLocal = (
  selected: string,
  optimal: string,
): ComplexityStatus => {
  const selectedKey = normalizeComplexityKey(selected)
  const optimalKey = normalizeComplexityKey(optimal)
  if (selectedKey === optimalKey) return 'correct'
  if (
    (selectedKey === 'o(m * n)' && optimalKey === 'o(n * m)') ||
    (selectedKey === 'o(n * m)' && optimalKey === 'o(m * n)')
  ) {
    return 'correct'
  }
  const sRank = COMPLEXITY_RANKS[selectedKey]
  const oRank = COMPLEXITY_RANKS[optimalKey]
  if (sRank !== undefined && oRank !== undefined && sRank > oRank) {
    return 'suboptimal'
  }
  return 'incorrect'
}

export const gradeComplexityLocal = (input: {
  selectedTime: string
  selectedSpace: string
  optimalTime: string
  optimalSpace: string
  explanation?: string
}): ComplexityGradeResult => {
  const timeStatus = compareComplexityLocal(input.selectedTime, input.optimalTime)
  const spaceStatus = compareComplexityLocal(input.selectedSpace, input.optimalSpace)
  const timeCorrect = timeStatus === 'correct'
  const spaceCorrect = spaceStatus === 'correct'
  return {
    selectedTime: input.selectedTime,
    selectedSpace: input.selectedSpace,
    optimalTime: input.optimalTime,
    optimalSpace: input.optimalSpace,
    timeStatus,
    spaceStatus,
    timeCorrect,
    spaceCorrect,
    bothCorrect: timeCorrect && spaceCorrect,
    explanation:
      input.explanation?.trim() ||
      `Optimal bounds are ${input.optimalTime} time and ${input.optimalSpace} space.`,
  }
}
