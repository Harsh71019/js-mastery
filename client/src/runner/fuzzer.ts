import type { TestCase } from '@/types/problem'

export type FuzzCaseCategory = 'boundary' | 'random' | 'stress'

export type InferredArgKind =
  | 'number'
  | 'string'
  | 'boolean'
  | 'number_array'
  | 'string_array'
  | 'matrix'
  | 'object'
  | 'array_of_objects'
  | 'generic_array'
  | 'unknown'

export type StringCharClass = 'lower' | 'upper' | 'digits' | 'alpha' | 'alnum' | 'mixed'

export interface InferredArgSpec {
  readonly index: number
  readonly kind: InferredArgKind
  readonly minNum?: number
  readonly maxNum?: number
  readonly allIntegers?: boolean
  readonly allNonNegative?: boolean
  readonly allPositive?: boolean
  readonly minLen?: number
  readonly maxLen?: number
  readonly charClass?: StringCharClass
  readonly sampleAlphabet?: string
  readonly matrixElementKind?: 'number' | 'string'
  readonly matrixSquare?: boolean
  readonly objectValueKind?: 'number' | 'string' | 'boolean' | 'array' | 'mixed'
  readonly sampleKeys?: readonly string[]
  readonly sampleValues: readonly unknown[]
}

export interface FuzzCase {
  readonly id: string
  readonly label: string
  readonly category: FuzzCaseCategory
  readonly input: readonly unknown[]
  readonly sizeHint: number
}

export interface FuzzSuite {
  readonly supported: boolean
  readonly reason?: string
  readonly argSpecs: readonly InferredArgSpec[]
  readonly edgeCases: readonly FuzzCase[]
  readonly stressCases: readonly FuzzCase[]
}

export interface FuzzGeneratorOptions {
  readonly seed?: number
  readonly randomCaseCount?: number
}

const isPlainObject = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val)

const createPrng = (seed: number): (() => number) => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const randInt = (rng: () => number, min: number, max: number): number => {
  const lo = Math.ceil(Math.min(min, max))
  const hi = Math.floor(Math.max(min, max))
  return lo + Math.floor(rng() * (hi - lo + 1))
}

const classifyStrings = (strings: readonly string[]): { charClass: StringCharClass; alphabet: string } => {
  const nonEmpty = strings.filter((s) => s.length > 0)
  if (nonEmpty.length === 0) {
    return { charClass: 'lower', alphabet: 'abcdef' }
  }
  const combined = nonEmpty.join('')
  const uniqueChars = Array.from(new Set(combined.split(''))).join('')

  if (/^[a-z]+$/.test(combined)) {
    return { charClass: 'lower', alphabet: uniqueChars.length >= 3 ? uniqueChars : 'abcdefghij' }
  }
  if (/^[A-Z]+$/.test(combined)) {
    return { charClass: 'upper', alphabet: uniqueChars.length >= 3 ? uniqueChars : 'ABCDEFGHIJ' }
  }
  if (/^[0-9]+$/.test(combined)) {
    return { charClass: 'digits', alphabet: uniqueChars.length >= 3 ? uniqueChars : '0123456789' }
  }
  if (/^[a-zA-Z]+$/.test(combined)) {
    return { charClass: 'alpha', alphabet: uniqueChars.length >= 4 ? uniqueChars : 'abcdeABCDE' }
  }
  if (/^[a-zA-Z0-9]+$/.test(combined)) {
    return { charClass: 'alnum', alphabet: uniqueChars.length >= 4 ? uniqueChars : 'abc123XYZ' }
  }
  return {
    charClass: 'mixed',
    alphabet: uniqueChars.length >= 2 ? uniqueChars : 'ab12 ()',
  }
}

const extractNumericStats = (nums: readonly number[]) => {
  if (nums.length === 0) {
    return {
      minNum: -10,
      maxNum: 10,
      allIntegers: true,
      allNonNegative: false,
      allPositive: false,
    }
  }
  let minNum = nums[0]!
  let maxNum = nums[0]!
  let allIntegers = true
  let allNonNegative = true
  let allPositive = true
  for (const n of nums) {
    if (n < minNum) minNum = n
    if (n > maxNum) maxNum = n
    if (!Number.isInteger(n)) allIntegers = false
    if (n < 0) allNonNegative = false
    if (n <= 0) allPositive = false
  }
  return { minNum, maxNum, allIntegers, allNonNegative, allPositive }
}

const normalizeTestArgs = (test: TestCase): readonly unknown[] => {
  const rawArgs = Array.isArray(test.input) ? test.input : [test.input]
  if (test.spreadInput && rawArgs.length === 1 && Array.isArray(rawArgs[0])) {
    return rawArgs[0]
  }
  return rawArgs
}

const inferSingleArgSpec = (index: number, samples: readonly unknown[]): InferredArgSpec => {
  const defined = samples.filter((v) => v !== undefined && v !== null)
  if (defined.length === 0) {
    return { index, kind: 'unknown', sampleValues: samples }
  }

  if (defined.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    const stats = extractNumericStats(defined as number[])
    return { index, kind: 'number', ...stats, sampleValues: samples }
  }

  if (defined.every((v) => typeof v === 'boolean')) {
    return { index, kind: 'boolean', sampleValues: samples }
  }

  if (defined.every((v) => typeof v === 'string')) {
    const strs = defined as string[]
    const lengths = strs.map((s) => s.length)
    const { charClass, alphabet } = classifyStrings(strs)
    return {
      index,
      kind: 'string',
      minLen: Math.min(...lengths),
      maxLen: Math.max(...lengths),
      charClass,
      sampleAlphabet: alphabet,
      sampleValues: samples,
    }
  }

  if (defined.every((v) => Array.isArray(v))) {
    const arrays = defined as unknown[][]
    const lengths = arrays.map((a) => a.length)
    const minLen = Math.min(...lengths)
    const maxLen = Math.max(...lengths)
    const flatItems = arrays.flat()

    if (flatItems.length === 0) {
      return {
        index,
        kind: 'number_array',
        minLen,
        maxLen,
        minNum: -10,
        maxNum: 10,
        allIntegers: true,
        allNonNegative: false,
        allPositive: false,
        sampleValues: samples,
      }
    }

    if (flatItems.every((item) => Array.isArray(item))) {
      const rows = flatItems as unknown[][]
      const cells = rows.flat()
      const matrixSquare = arrays.every(
        (m) => m.length === 0 || m.every((row) => Array.isArray(row) && row.length === m.length),
      )
      if (cells.length === 0 || cells.every((c) => typeof c === 'number' && Number.isFinite(c))) {
        const stats = extractNumericStats(cells as number[])
        return {
          index,
          kind: 'matrix',
          matrixElementKind: 'number',
          matrixSquare,
          minLen,
          maxLen,
          ...stats,
          sampleValues: samples,
        }
      }
      if (cells.every((c) => typeof c === 'string')) {
        const { charClass, alphabet } = classifyStrings(cells as string[])
        return {
          index,
          kind: 'matrix',
          matrixElementKind: 'string',
          matrixSquare,
          minLen,
          maxLen,
          charClass,
          sampleAlphabet: alphabet,
          sampleValues: samples,
        }
      }
      return { index, kind: 'generic_array', minLen, maxLen, sampleValues: samples }
    }

    if (flatItems.every((item) => typeof item === 'number' && Number.isFinite(item))) {
      const stats = extractNumericStats(flatItems as number[])
      return {
        index,
        kind: 'number_array',
        minLen,
        maxLen,
        ...stats,
        sampleValues: samples,
      }
    }

    if (flatItems.every((item) => typeof item === 'string')) {
      const strs = flatItems as string[]
      const { charClass, alphabet } = classifyStrings(strs)
      return {
        index,
        kind: 'string_array',
        minLen,
        maxLen,
        charClass,
        sampleAlphabet: alphabet,
        sampleValues: samples,
      }
    }

    if (flatItems.every((item) => isPlainObject(item))) {
      const objs = flatItems as Record<string, unknown>[]
      const keySet = new Set<string>()
      const vals: unknown[] = []
      for (const obj of objs) {
        for (const [k, v] of Object.entries(obj)) {
          keySet.add(k)
          vals.push(v)
        }
      }
      const objectValueKind = inferObjectValueKind(vals)
      return {
        index,
        kind: 'array_of_objects',
        minLen,
        maxLen,
        sampleKeys: Array.from(keySet).slice(0, 8),
        objectValueKind,
        sampleValues: samples,
      }
    }

    return { index, kind: 'generic_array', minLen, maxLen, sampleValues: samples }
  }

  if (defined.every((v) => isPlainObject(v))) {
    const objs = defined as Record<string, unknown>[]
    const keySet = new Set<string>()
    const vals: unknown[] = []
    const sizes: number[] = []
    for (const obj of objs) {
      const entries = Object.entries(obj)
      sizes.push(entries.length)
      for (const [k, v] of entries) {
        keySet.add(k)
        vals.push(v)
      }
    }
    const objectValueKind = inferObjectValueKind(vals)
    return {
      index,
      kind: 'object',
      minLen: Math.min(...sizes),
      maxLen: Math.max(...sizes),
      sampleKeys: Array.from(keySet).slice(0, 12),
      objectValueKind,
      sampleValues: samples,
    }
  }

  return { index, kind: 'unknown', sampleValues: samples }
}

const inferObjectValueKind = (
  vals: readonly unknown[],
): 'number' | 'string' | 'boolean' | 'array' | 'mixed' => {
  if (vals.length === 0) return 'number'
  if (vals.every((v) => typeof v === 'number')) return 'number'
  if (vals.every((v) => typeof v === 'string')) return 'string'
  if (vals.every((v) => typeof v === 'boolean')) return 'boolean'
  if (vals.every((v) => Array.isArray(v))) return 'array'
  return 'mixed'
}

export const inferArgumentSpecs = (visibleTests: readonly TestCase[]): readonly InferredArgSpec[] => {
  if (visibleTests.length === 0) return []
  const normalized = visibleTests.map(normalizeTestArgs)
  const arityCounts = new Map<number, number>()
  for (const args of normalized) {
    arityCounts.set(args.length, (arityCounts.get(args.length) ?? 0) + 1)
  }
  let targetArity = normalized[0]!.length
  let bestCount = 0
  for (const [arity, count] of arityCounts.entries()) {
    if (count > bestCount) {
      bestCount = count
      targetArity = arity
    }
  }

  const specs: InferredArgSpec[] = []
  for (let i = 0; i < targetArity; i++) {
    const colSamples = normalized
      .filter((args) => args.length === targetArity)
      .map((args) => args[i])
    specs.push(inferSingleArgSpec(i, colSamples))
  }
  return specs
}

const makeString = (length: number, alphabet: string, rng: () => number): string => {
  const chars = alphabet.length > 0 ? alphabet : 'abcdef'
  const out = new Array<string>(length)
  for (let i = 0; i < length; i++) {
    out[i] = chars[Math.floor(rng() * chars.length)]!
  }
  return out.join('')
}

const makeObject = (
  size: number,
  spec: InferredArgSpec,
  rng: () => number,
  mode: 'normal' | 'duplicates' | 'negative',
): Record<string, unknown> => {
  const result: Record<string, unknown> = {}
  const keys =
    size <= (spec.sampleKeys?.length ?? 0) && spec.sampleKeys
      ? spec.sampleKeys.slice(0, size)
      : Array.from({ length: size }, (_, i) => `k${i}`)

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!
    if (spec.objectValueKind === 'string') {
      result[key] = mode === 'duplicates' ? 'a' : `v${i % 26}`
    } else if (spec.objectValueKind === 'boolean') {
      result[key] = mode === 'duplicates' ? true : i % 2 === 0
    } else if (spec.objectValueKind === 'array') {
      result[key] = mode === 'duplicates' ? [1, 1] : [i, i + 1]
    } else {
      if (mode === 'duplicates') result[key] = 5
      else if (mode === 'negative') result[key] = i === 0 ? 0 : -((i % 9) + 1)
      else result[key] = randInt(rng, -20, 50)
    }
  }
  return result
}

const makeMatrix = (
  rows: number,
  cols: number,
  spec: InferredArgSpec,
  rng: () => number,
  mode: 'normal' | 'duplicates' | 'negative' | 'sorted' | 'reverse',
): unknown[][] => {
  const isStr = spec.matrixElementKind === 'string'
  const alpha = spec.sampleAlphabet ?? '01'
  const matrix: unknown[][] = []
  let seq = 1
  const total = rows * cols
  for (let r = 0; r < rows; r++) {
    const row: unknown[] = []
    for (let c = 0; c < cols; c++) {
      if (isStr) {
        if (mode === 'duplicates') row.push(alpha[0] ?? 'a')
        else row.push(alpha[Math.floor(rng() * alpha.length)] ?? 'a')
      } else {
        if (mode === 'duplicates') row.push(1)
        else if (mode === 'negative') row.push(r === 0 && c === 0 ? 0 : -((r + c) % 5) - 1)
        else if (mode === 'sorted') row.push(seq++)
        else if (mode === 'reverse') row.push(total - seq++ + 1)
        else row.push(randInt(rng, spec.allNonNegative ? 0 : -10, Math.max(10, spec.maxNum ?? 10)))
      }
    }
    matrix.push(row)
  }
  return matrix
}

const estimateInputSize = (args: readonly unknown[]): number => {
  let total = 0
  for (const arg of args) {
    if (Array.isArray(arg)) {
      if (arg.length > 0 && Array.isArray(arg[0])) {
        total += arg.reduce((acc, row) => acc + (Array.isArray(row) ? row.length : 1), 0)
      } else {
        total += arg.length
      }
    } else if (typeof arg === 'string') {
      total += arg.length
    } else if (isPlainObject(arg)) {
      total += Object.keys(arg).length
    } else if (typeof arg === 'number') {
      total += Math.min(Math.abs(arg), 1_000_000)
    } else {
      total += 1
    }
  }
  return total
}

const pickPrimaryArgIndex = (specs: readonly InferredArgSpec[]): number => {
  const priority: readonly InferredArgKind[] = [
    'number_array',
    'string_array',
    'matrix',
    'string',
    'array_of_objects',
    'object',
    'generic_array',
    'number',
    'boolean',
    'unknown',
  ]
  for (const kind of priority) {
    const idx = specs.findIndex((s) => s.kind === kind)
    if (idx !== -1) return idx
  }
  return 0
}

const deriveSecondaryArg = (
  spec: InferredArgSpec,
  primaryVal: unknown,
  rng: () => number,
  isStress: boolean,
): unknown => {
  if (spec.kind === 'number') {
    if (Array.isArray(primaryVal)) {
      if (primaryVal.length === 0) return spec.allPositive ? 1 : 0
      const nums = primaryVal.filter((v): v is number => typeof v === 'number')
      if (nums.length > 0) {
        // If visible secondary numbers were small positive counts/windows relative to array length
        const maxSample = spec.maxNum ?? 5
        if (spec.allPositive && maxSample <= 10 && primaryVal.length >= 2) {
          return isStress
            ? Math.min(Math.max(2, Math.floor(primaryVal.length / 4)), 500)
            : Math.min(maxSample, primaryVal.length)
        }
        // Otherwise pick a realistic target (e.g. sum of two elements or an element near the end)
        const a = nums[Math.floor(nums.length * 0.7)]!
        const b = nums[nums.length - 1]!
        return isStress ? a + b : b
      }
      return Math.min(Math.max(1, primaryVal.length), isStress ? 500 : 3)
    }
    if (typeof primaryVal === 'string') {
      return primaryVal.length === 0 ? 0 : Math.min(2, primaryVal.length)
    }
    return spec.sampleValues[0] ?? (spec.allPositive ? 1 : 0)
  }

  if (spec.kind === 'string') {
    if (typeof primaryVal === 'string' && primaryVal.length > 0) {
      const subLen = Math.max(1, Math.min(isStress ? 12 : 3, primaryVal.length))
      return primaryVal.slice(primaryVal.length - subLen)
    }
    return spec.sampleValues[0] ?? 'a'
  }

  if (spec.kind === 'boolean') {
    return typeof spec.sampleValues[0] === 'boolean' ? spec.sampleValues[0] : true
  }

  if (spec.kind === 'number_array') {
    const len = isStress ? 500 : 4
    return Array.from({ length: len }, () =>
      randInt(rng, spec.allNonNegative ? 0 : -10, Math.max(10, spec.maxNum ?? 10)),
    )
  }

  if (spec.kind === 'string_array') {
    const len = isStress ? 200 : 3
    return Array.from({ length: len }, () => makeString(3, spec.sampleAlphabet ?? 'abc', rng))
  }

  return spec.sampleValues[0] ?? null
}

const buildTupleWithPrimary = (
  specs: readonly InferredArgSpec[],
  primaryIdx: number,
  primaryVal: unknown,
  rng: () => number,
  isStress: boolean,
): readonly unknown[] =>
  specs.map((spec, idx) =>
    idx === primaryIdx ? primaryVal : deriveSecondaryArg(spec, primaryVal, rng, isStress),
  )

const generatePrimaryBoundaryVariants = (
  spec: InferredArgSpec,
  rng: () => number,
): Array<{ label: string; value: unknown }> => {
  const variants: Array<{ label: string; value: unknown }> = []

  switch (spec.kind) {
    case 'number_array': {
      variants.push({ label: 'Empty Array', value: [] })
      variants.push({ label: 'Single Element (Zero)', value: [0] })
      variants.push({ label: 'Single Element (Positive)', value: [1] })
      variants.push({ label: 'Single Element (Negative)', value: [-1] })
      variants.push({ label: 'All Duplicates', value: [7, 7, 7, 7, 7] })
      variants.push({ label: 'All Zeros', value: [0, 0, 0, 0] })
      variants.push({ label: 'Negative & Zero Mix', value: [-10, -3, 0, 4, 9] })
      variants.push({ label: 'All Negatives', value: [-8, -5, -2, -1] })
      variants.push({
        label: 'Already Sorted',
        value: spec.allNonNegative ? [0, 1, 2, 3, 4, 5, 6] : [-5, -2, 0, 1, 3, 6, 9],
      })
      variants.push({
        label: 'Reverse Sorted',
        value: spec.allNonNegative ? [6, 5, 4, 3, 2, 1, 0] : [9, 6, 3, 1, 0, -2, -5],
      })
      variants.push({ label: 'Two Elements (Swapped)', value: [2, 1] })
      break
    }

    case 'string': {
      const alpha = spec.sampleAlphabet ?? 'abcdef'
      const ch = alpha[0] ?? 'a'
      variants.push({ label: 'Empty String', value: '' })
      variants.push({ label: 'Single Character', value: ch })
      variants.push({ label: 'All Duplicate Characters', value: ch.repeat(6) })
      variants.push({ label: 'Two Distinct Characters', value: `${ch}${alpha[1] ?? 'b'}` })
      variants.push({ label: 'Already Sorted String', value: 'abcdef' })
      variants.push({ label: 'Reverse Sorted String', value: 'fedcba' })
      variants.push({ label: 'Palindrome String', value: 'abccba' })
      variants.push({ label: 'Whitespace & Zeroes', value: '0 0' })
      break
    }

    case 'string_array': {
      const alpha = spec.sampleAlphabet ?? 'abcd'
      const ch = alpha[0] ?? 'a'
      variants.push({ label: 'Empty Array', value: [] })
      variants.push({ label: 'Single Empty String', value: [''] })
      variants.push({ label: 'Single Element', value: [ch] })
      variants.push({ label: 'All Duplicates', value: ['dup', 'dup', 'dup', 'dup'] })
      variants.push({ label: 'Already Sorted', value: ['a', 'b', 'c', 'd', 'e'] })
      variants.push({ label: 'Reverse Sorted', value: ['e', 'd', 'c', 'b', 'a'] })
      break
    }

    case 'matrix': {
      variants.push({ label: 'Empty Matrix', value: [] })
      variants.push({ label: 'Single Cell (1×1)', value: makeMatrix(1, 1, spec, rng, 'normal') })
      variants.push({ label: 'All Duplicates (3×3)', value: makeMatrix(3, 3, spec, rng, 'duplicates') })
      variants.push({ label: 'Negative & Zero Matrix (2×2)', value: makeMatrix(2, 2, spec, rng, 'negative') })
      variants.push({ label: 'Sorted Matrix (3×3)', value: makeMatrix(3, 3, spec, rng, 'sorted') })
      variants.push({ label: 'Reverse Sorted Matrix (3×3)', value: makeMatrix(3, 3, spec, rng, 'reverse') })
      if (!spec.matrixSquare) {
        variants.push({ label: 'Single Row (1×4)', value: makeMatrix(1, 4, spec, rng, 'sorted') })
        variants.push({ label: 'Single Column (4×1)', value: makeMatrix(4, 1, spec, rng, 'sorted') })
      }
      break
    }

    case 'object': {
      variants.push({ label: 'Empty Object', value: {} })
      variants.push({ label: 'Single Key', value: makeObject(1, spec, rng, 'normal') })
      variants.push({ label: 'All Duplicate Values', value: makeObject(4, spec, rng, 'duplicates') })
      variants.push({ label: 'Negative & Zero Values', value: makeObject(4, spec, rng, 'negative') })
      break
    }

    case 'array_of_objects': {
      variants.push({ label: 'Empty Array', value: [] })
      variants.push({ label: 'Single Object', value: [makeObject(2, spec, rng, 'normal')] })
      const dup = makeObject(2, spec, rng, 'duplicates')
      variants.push({ label: 'All Duplicate Objects', value: [dup, { ...dup }, { ...dup }] })
      variants.push({
        label: 'Negative & Zero Values',
        value: [makeObject(2, spec, rng, 'negative'), makeObject(2, spec, rng, 'normal')],
      })
      break
    }

    case 'number': {
      variants.push({ label: 'Zero (0)', value: 0 })
      variants.push({ label: 'Single Unit (1)', value: 1 })
      variants.push({ label: 'Negative (-1)', value: -1 })
      variants.push({ label: 'Negative (-10)', value: -10 })
      variants.push({ label: 'Small Positive (2)', value: 2 })
      variants.push({ label: 'Medium Positive (10)', value: 10 })
      break
    }

    case 'boolean': {
      variants.push({ label: 'False', value: false })
      variants.push({ label: 'True', value: true })
      break
    }

    default: {
      if (spec.sampleValues[0] !== undefined) {
        variants.push({ label: 'Empty Array', value: [] })
      }
      break
    }
  }

  return variants
}

const generateRandomPrimaryValue = (
  spec: InferredArgSpec,
  size: number,
  rng: () => number,
): unknown => {
  switch (spec.kind) {
    case 'number_array': {
      const lo = spec.allNonNegative ? 0 : Math.min(-15, spec.minNum ?? -15)
      const hi = Math.max(15, Math.min(100, spec.maxNum ?? 15))
      return Array.from({ length: size }, () => randInt(rng, lo, hi))
    }
    case 'string':
      return makeString(size, spec.sampleAlphabet ?? 'abcdef', rng)
    case 'string_array':
      return Array.from({ length: size }, () => makeString(randInt(rng, 1, 5), spec.sampleAlphabet ?? 'abcd', rng))
    case 'matrix': {
      const dim = Math.max(2, Math.min(5, Math.round(Math.sqrt(size)) + 1))
      return makeMatrix(dim, dim, spec, rng, 'normal')
    }
    case 'object':
      return makeObject(size, spec, rng, 'normal')
    case 'array_of_objects':
      return Array.from({ length: size }, () => makeObject(2, spec, rng, 'normal'))
    case 'number': {
      const lo = spec.allNonNegative ? 0 : -50
      const hi = Math.min(100, Math.max(20, (spec.maxNum ?? 20) * 2))
      return randInt(rng, lo, hi)
    }
    default:
      return spec.sampleValues[0] ?? null
  }
}

const generateStressCasesForPrimary = (
  specs: readonly InferredArgSpec[],
  primaryIdx: number,
  rng: () => number,
): readonly FuzzCase[] => {
  const spec = specs[primaryIdx]!
  const cases: FuzzCase[] = []

  const addStress = (id: string, label: string, primaryVal: unknown) => {
    const input = buildTupleWithPrimary(specs, primaryIdx, primaryVal, rng, true)
    cases.push({
      id,
      label,
      category: 'stress',
      input,
      sizeHint: estimateInputSize(input),
    })
  }

  switch (spec.kind) {
    case 'number_array': {
      const lo = spec.allNonNegative ? 0 : -10_000
      const hi = 10_000
      const arr2k = Array.from({ length: 2_000 }, () => randInt(rng, lo, hi))
      addStress('stress-arr-2k', 'Large Array (N = 2,000 · Random)', arr2k)

      const arr8kRev = Array.from({ length: 8_000 }, (_, i) => 8_000 - i)
      addStress('stress-arr-8k-rev', 'Large Array (N = 8,000 · Reverse Sorted)', arr8kRev)

      const arr15k = Array.from({ length: 15_000 }, () => randInt(rng, lo, hi))
      addStress('stress-arr-15k', 'Stress Array (N = 15,000 · O(N²) Trap)', arr15k)
      break
    }

    case 'string': {
      const alpha = spec.sampleAlphabet ?? 'abcdefghij'
      addStress('stress-str-2k', 'Large String (N = 2,000)', makeString(2_000, alpha, rng))
      addStress('stress-str-8k', 'Large String (N = 8,000)', makeString(8_000, alpha, rng))
      addStress('stress-str-15k', 'Stress String (N = 15,000 · O(N²) Trap)', makeString(15_000, alpha, rng))
      break
    }

    case 'string_array': {
      const alpha = spec.sampleAlphabet ?? 'abcdef'
      addStress(
        'stress-sarr-1k',
        'Large String Array (N = 1,000)',
        Array.from({ length: 1_000 }, () => makeString(5, alpha, rng)),
      )
      addStress(
        'stress-sarr-5k',
        'Stress String Array (N = 5,000 · O(N²) Trap)',
        Array.from({ length: 5_000 }, () => makeString(5, alpha, rng)),
      )
      break
    }

    case 'matrix': {
      addStress('stress-mat-25', 'Large Matrix (25×25 = 625 cells)', makeMatrix(25, 25, spec, rng, 'normal'))
      addStress('stress-mat-50', 'Large Matrix (50×50 = 2,500 cells)', makeMatrix(50, 50, spec, rng, 'normal'))
      addStress('stress-mat-80', 'Stress Matrix (80×80 = 6,400 cells)', makeMatrix(80, 80, spec, rng, 'normal'))
      break
    }

    case 'object': {
      addStress('stress-obj-500', 'Large Object (500 keys)', makeObject(500, spec, rng, 'normal'))
      addStress('stress-obj-2k', 'Large Object (2,000 keys)', makeObject(2_000, spec, rng, 'normal'))
      addStress('stress-obj-5k', 'Stress Object (5,000 keys)', makeObject(5_000, spec, rng, 'normal'))
      break
    }

    case 'array_of_objects': {
      addStress(
        'stress-aobj-1k',
        'Large Object Array (N = 1,000)',
        Array.from({ length: 1_000 }, () => makeObject(3, spec, rng, 'normal')),
      )
      addStress(
        'stress-aobj-5k',
        'Stress Object Array (N = 5,000)',
        Array.from({ length: 5_000 }, () => makeObject(3, spec, rng, 'normal')),
      )
      break
    }

    case 'number': {
      const maxSample = Math.abs(spec.maxNum ?? 10)
      if (maxSample <= 15) {
        addStress('stress-num-20', 'Scaled Input (N = 20)', 20)
        addStress('stress-num-30', 'Scaled Input (N = 30)', 30)
      } else if (maxSample <= 100) {
        addStress('stress-num-500', 'Large Input (N = 500)', 500)
        addStress('stress-num-2k', 'Stress Input (N = 2,000)', 2_000)
      } else {
        addStress('stress-num-10k', 'Large Input (N = 10,000)', 10_000)
        addStress('stress-num-50k', 'Stress Input (N = 50,000)', 50_000)
      }
      break
    }

    default:
      break
  }

  return cases
}

export const generateFuzzSuite = (
  tests: readonly TestCase[],
  hasReferenceSolution: boolean,
  options: FuzzGeneratorOptions = {},
): FuzzSuite => {
  if (!hasReferenceSolution) {
    return {
      supported: false,
      reason: 'Stress & Edge Test requires a reference solution to validate generated inputs.',
      argSpecs: [],
      edgeCases: [],
      stressCases: [],
    }
  }

  const visibleTests = tests.filter((t) => !t.hidden)
  if (visibleTests.length === 0) {
    return {
      supported: false,
      reason: 'No visible test cases available to infer input shapes.',
      argSpecs: [],
      edgeCases: [],
      stressCases: [],
    }
  }

  const hasUnsupportedFlags = visibleTests.some(
    (t) => t.isEval || t.isGenerator || t.isAsyncGenerator || t.isIterable || t.isAsyncIterable,
  )
  if (hasUnsupportedFlags) {
    return {
      supported: false,
      reason: 'Auto-fuzzing is not supported for eval/generator/async-iterable problem signatures.',
      argSpecs: [],
      edgeCases: [],
      stressCases: [],
    }
  }

  const argSpecs = inferArgumentSpecs(visibleTests)
  if (argSpecs.length === 0 || argSpecs.every((s) => s.kind === 'unknown')) {
    return {
      supported: false,
      reason: 'Could not infer a fuzzable input shape from visible test cases.',
      argSpecs,
      edgeCases: [],
      stressCases: [],
    }
  }

  const rng = createPrng(options.seed ?? 0x5eed1234)
  const primaryIdx = pickPrimaryArgIndex(argSpecs)
  const primarySpec = argSpecs[primaryIdx]!

  const seen = new Set<string>()
  const edgeCases: FuzzCase[] = []

  const pushEdgeCase = (id: string, label: string, category: 'boundary' | 'random', input: readonly unknown[]) => {
    let key: string
    try {
      key = JSON.stringify(input)
    } catch {
      return
    }
    if (seen.has(key)) return
    seen.add(key)
    edgeCases.push({
      id,
      label,
      category,
      input,
      sizeHint: estimateInputSize(input),
    })
  }

  const boundaryVariants = generatePrimaryBoundaryVariants(primarySpec, rng)
  boundaryVariants.forEach((variant, idx) => {
    const tuple = buildTupleWithPrimary(argSpecs, primaryIdx, variant.value, rng, false)
    pushEdgeCase(`edge-${idx}`, variant.label, 'boundary', tuple)
  })

  // Also test boundary values on secondary numeric args (e.g., k = 0, k = 1) with a small primary sample
  if (argSpecs.length > 1 && argSpecs[1]?.kind === 'number') {
    const samplePrimary = primarySpec.sampleValues[0]
    if (samplePrimary !== undefined) {
      for (const secVal of [0, 1, -1]) {
        const tuple = argSpecs.map((s, idx) => {
          if (idx === primaryIdx) return samplePrimary
          if (idx === 1) return secVal
          return deriveSecondaryArg(s, samplePrimary, rng, false)
        })
        pushEdgeCase(`edge-sec-${secVal}`, `Secondary Arg Edge (${secVal})`, 'boundary', tuple)
      }
    }
  }

  const randomCount = options.randomCaseCount ?? 8
  for (let i = 0; i < randomCount; i++) {
    const size = 2 + i * 2
    const val = generateRandomPrimaryValue(primarySpec, size, rng)
    const tuple = buildTupleWithPrimary(argSpecs, primaryIdx, val, rng, false)
    pushEdgeCase(`rand-${i}`, `Random Fuzz (Size ${size})`, 'random', tuple)
  }

  const stressCases = generateStressCasesForPrimary(argSpecs, primaryIdx, rng)

  return {
    supported: true,
    argSpecs,
    edgeCases,
    stressCases,
  }
}
