import { isValidBigOString } from './complexity'
import { isValidCompanyFrequency, isValidCompanyRecency } from './companyStats'

export interface ValidationError {
  field: string
  message: string
}

const VALID_DIFFICULTIES = ['Beginner', 'Easy', 'Medium', 'Hard'] as const

const SHARED_REQUIRED_STRINGS = [
  'id', 'title', 'category', 'patternTag', 'patternExplanation',
] as const

const SHARED_WITH_DESCRIPTION = [...SHARED_REQUIRED_STRINGS, 'description'] as const

const CODING_REQUIRED_STRINGS = [
  'functionName', 'starterCode', 'solution', 'skeletonHint',
] as const

export const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const checkShared = (doc: Record<string, unknown>, requireDescription = true): ValidationError[] => {
  const errors: ValidationError[] = []

  const fields = requireDescription ? SHARED_WITH_DESCRIPTION : SHARED_REQUIRED_STRINGS
  for (const field of fields) {
    if (typeof doc[field] !== 'string' || !(doc[field] as string).trim()) {
      errors.push({ field, message: 'required non-empty string' })
    }
  }

  if (!VALID_DIFFICULTIES.includes(doc.difficulty as (typeof VALID_DIFFICULTIES)[number])) {
    errors.push({ field: 'difficulty', message: `must be one of: ${VALID_DIFFICULTIES.join(', ')}` })
  }

  if (typeof doc.estimatedMinutes !== 'number' || (doc.estimatedMinutes as number) <= 0) {
    errors.push({ field: 'estimatedMinutes', message: 'required positive number' })
  }

  if (doc.companyStats !== undefined) {
    if (!Array.isArray(doc.companyStats)) {
      errors.push({ field: 'companyStats', message: 'must be an array when provided' })
    } else {
      const seenSlugs = new Set<string>()
      for (let i = 0; i < doc.companyStats.length; i++) {
        const stat = doc.companyStats[i]
        if (!stat || typeof stat !== 'object' || Array.isArray(stat)) {
          errors.push({ field: `companyStats[${i}]`, message: 'must be an object' })
          continue
        }
        const rec = stat as Record<string, unknown>
        if (typeof rec.slug !== 'string' || !rec.slug.trim()) {
          errors.push({ field: `companyStats[${i}].slug`, message: 'required non-empty string' })
        } else {
          const normalized = rec.slug.trim()
          if (seenSlugs.has(normalized)) {
            errors.push({ field: `companyStats[${i}].slug`, message: `duplicate company slug "${normalized}"` })
          }
          seenSlugs.add(normalized)
        }
        if (!isValidCompanyFrequency(rec.frequency)) {
          errors.push({ field: `companyStats[${i}].frequency`, message: 'must be an integer from 1 to 5' })
        }
        if (!isValidCompanyRecency(rec.recency)) {
          errors.push({ field: `companyStats[${i}].recency`, message: 'must be one of: 30d, 3m, 6m, 1y' })
        }
      }
    }
  }

  return errors
}

const validateCodingFields = (doc: Record<string, unknown>): ValidationError[] => {
  const errors = checkShared(doc)

  for (const field of CODING_REQUIRED_STRINGS) {
    if (typeof doc[field] !== 'string' || !(doc[field] as string).trim()) {
      errors.push({ field, message: 'required non-empty string' })
    }
  }

  if (!Array.isArray(doc.whatShouldHappen) || (doc.whatShouldHappen as unknown[]).length === 0) {
    errors.push({ field: 'whatShouldHappen', message: 'required non-empty array' })
  }

  if (!Array.isArray(doc.tests) || (doc.tests as unknown[]).length < 4) {
    errors.push({ field: 'tests', message: 'requires at least 4 test cases' })
  }

  const tt = doc.traceTable as Record<string, unknown> | undefined
  if (!tt || typeof tt.inputLabel !== 'string' || !Array.isArray(tt.columns) || !Array.isArray(tt.rows)) {
    errors.push({ field: 'traceTable', message: 'required: { inputLabel: string, columns: string[], rows: any[] }' })
  }

  if (doc.optimalTimeComplexity !== undefined && !isValidBigOString(doc.optimalTimeComplexity)) {
    errors.push({ field: 'optimalTimeComplexity', message: 'must be a valid Big-O string such as O(n) or O(n log n)' })
  }

  if (doc.optimalSpaceComplexity !== undefined && !isValidBigOString(doc.optimalSpaceComplexity)) {
    errors.push({ field: 'optimalSpaceComplexity', message: 'must be a valid Big-O string such as O(1) or O(n)' })
  }

  if (
    doc.complexityExplanation !== undefined &&
    (typeof doc.complexityExplanation !== 'string' || !(doc.complexityExplanation as string).trim())
  ) {
    errors.push({ field: 'complexityExplanation', message: 'must be a non-empty string when provided' })
  }

  if (doc.followUps !== undefined) {
    if (!Array.isArray(doc.followUps)) {
      errors.push({ field: 'followUps', message: 'must be an array when provided' })
    } else {
      for (let i = 0; i < doc.followUps.length; i++) {
        const fu = doc.followUps[i] as Record<string, unknown> | null | undefined
        if (!fu || typeof fu !== 'object') {
          errors.push({ field: `followUps[${i}]`, message: 'must be an object' })
          continue
        }
        if (typeof fu.prompt !== 'string' || !fu.prompt.trim()) {
          errors.push({ field: `followUps[${i}].prompt`, message: 'required non-empty string' })
        }
        if (typeof fu.constraintHint !== 'string' || !fu.constraintHint.trim()) {
          errors.push({ field: `followUps[${i}].constraintHint`, message: 'required non-empty string' })
        }
        if (typeof fu.optimalComplexity !== 'string' || !fu.optimalComplexity.trim()) {
          errors.push({ field: `followUps[${i}].optimalComplexity`, message: 'required non-empty string' })
        }
        if (!Array.isArray(fu.tests) || fu.tests.length === 0) {
          errors.push({ field: `followUps[${i}].tests`, message: 'requires at least 1 test case' })
        }
      }
    }
  }

  if (doc.approaches !== undefined) {
    if (!Array.isArray(doc.approaches) || doc.approaches.length === 0) {
      errors.push({ field: 'approaches', message: 'must be a non-empty array when provided' })
    } else {
      const APPROACH_STRINGS = ['name', 'intuition', 'code', 'keyInvariant'] as const
      for (let i = 0; i < doc.approaches.length; i++) {
        const approach = doc.approaches[i]
        if (!approach || typeof approach !== 'object' || Array.isArray(approach)) {
          errors.push({ field: `approaches[${i}]`, message: 'must be an object' })
          continue
        }
        const rec = approach as Record<string, unknown>
        for (const field of APPROACH_STRINGS) {
          if (typeof rec[field] !== 'string' || !(rec[field] as string).trim()) {
            errors.push({ field: `approaches[${i}].${field}`, message: 'required non-empty string' })
          }
        }
        if (!isValidBigOString(rec.timeComplexity)) {
          errors.push({
            field: `approaches[${i}].timeComplexity`,
            message: 'must be a valid Big-O string such as O(n) or O(n^2)',
          })
        }
        if (!isValidBigOString(rec.spaceComplexity)) {
          errors.push({
            field: `approaches[${i}].spaceComplexity`,
            message: 'must be a valid Big-O string such as O(1) or O(n)',
          })
        }
      }
    }
  }

  return errors
}

const validateMcqFields = (doc: Record<string, unknown>): ValidationError[] => {
  const errors = checkShared(doc)

  const options = doc.options as unknown[] | undefined
  if (!Array.isArray(options) || options.length < 2 || options.length > 6) {
    errors.push({ field: 'options', message: 'required array of 2–6 strings' })
  } else if (options.some((o) => typeof o !== 'string' || !(o as string).trim())) {
    errors.push({ field: 'options', message: 'all options must be non-empty strings' })
  }

  const validOptions = Array.isArray(options) && options.length >= 2
  if (
    typeof doc.correctIndex !== 'number' ||
    !Number.isInteger(doc.correctIndex as number) ||
    (validOptions && ((doc.correctIndex as number) < 0 || (doc.correctIndex as number) >= (options as unknown[]).length))
  ) {
    errors.push({ field: 'correctIndex', message: 'required integer, valid index into options' })
  }

  if (typeof doc.explanation !== 'string' || !(doc.explanation as string).trim()) {
    errors.push({ field: 'explanation', message: 'required non-empty string' })
  }

  return errors
}

const validateTrickFields = (doc: Record<string, unknown>): ValidationError[] => {
  const errors = checkShared(doc, false)

  if (typeof doc.codeSnippet !== 'string' || !(doc.codeSnippet as string).trim()) {
    errors.push({ field: 'codeSnippet', message: 'required non-empty string' })
  }

  const options = doc.options as unknown[] | undefined
  if (!Array.isArray(options) || options.length < 2 || options.length > 6) {
    errors.push({ field: 'options', message: 'required array of 2–6 strings' })
  } else if (options.some((o) => typeof o !== 'string' || !(o as string).trim())) {
    errors.push({ field: 'options', message: 'all options must be non-empty strings' })
  }

  const validOptions = Array.isArray(options) && options.length >= 2
  if (
    typeof doc.correctIndex !== 'number' ||
    !Number.isInteger(doc.correctIndex as number) ||
    (validOptions && ((doc.correctIndex as number) < 0 || (doc.correctIndex as number) >= (options as unknown[]).length))
  ) {
    errors.push({ field: 'correctIndex', message: 'required integer, valid index into options' })
  }

  if (typeof doc.gotchaExplanation !== 'string' || !(doc.gotchaExplanation as string).trim()) {
    errors.push({ field: 'gotchaExplanation', message: 'required non-empty string' })
  }

  return errors
}

const validateDebugFields = (doc: Record<string, unknown>): ValidationError[] => {
  const errors = validateCodingFields(doc)
  if (
    typeof doc.starterCode === 'string' &&
    typeof doc.solution === 'string' &&
    doc.starterCode.trim() &&
    doc.starterCode.trim() === doc.solution.trim()
  ) {
    errors.push({ field: 'starterCode', message: 'debug starterCode must differ from solution' })
  }
  return errors
}

const validateUiFields = (doc: Record<string, unknown>): ValidationError[] => {
  const errors = checkShared(doc)

  if (!Array.isArray(doc.whatShouldHappen) || (doc.whatShouldHappen as unknown[]).length === 0) {
    errors.push({ field: 'whatShouldHappen', message: 'required non-empty array' })
  }

  for (const field of ['starterHtml', 'starterJs', 'solutionHtml', 'solutionJs'] as const) {
    if (typeof doc[field] !== 'string' || !(doc[field] as string).trim()) {
      errors.push({ field, message: 'required non-empty string' })
    }
  }

  for (const field of ['starterCss', 'solutionCss'] as const) {
    if (doc[field] !== undefined && typeof doc[field] !== 'string') {
      errors.push({ field, message: 'must be a string when provided' })
    }
  }

  if (!Array.isArray(doc.uiChecks) || (doc.uiChecks as unknown[]).length < 2) {
    errors.push({ field: 'uiChecks', message: 'requires at least 2 UI checks' })
  } else {
    const checks = doc.uiChecks as unknown[]
    for (let i = 0; i < checks.length; i++) {
      const check = checks[i]
      if (!check || typeof check !== 'object' || Array.isArray(check)) {
        errors.push({ field: `uiChecks[${i}]`, message: 'must be an object' })
        continue
      }
      const rec = check as Record<string, unknown>
      for (const key of ['id', 'label', 'testCode'] as const) {
        if (typeof rec[key] !== 'string' || !(rec[key] as string).trim()) {
          errors.push({ field: `uiChecks[${i}].${key}`, message: 'required non-empty string' })
        }
      }
    }
  }

  return errors
}

export const validateProblem = (doc: Record<string, unknown>): ValidationError[] => {
  if (doc.type === 'ui')    return validateUiFields(doc)
  if (doc.type === 'trick') return validateTrickFields(doc)
  if (doc.type === 'mcq')   return validateMcqFields(doc)
  if (doc.type === 'debug') return validateDebugFields(doc)
  return validateCodingFields(doc)
}
