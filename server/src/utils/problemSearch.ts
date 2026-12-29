import { escapeRegex } from './problem-validation'

export const MIN_TEXT_SEARCH_LENGTH = 3

/**
 * Returns true when a search query is suitable for MongoDB `$text` search.
 * Short queries (< 3 chars) or symbol-only queries fall back to partial `$regex` matching.
 */
export const shouldUseTextSearch = (rawSearch: string): boolean => {
  const trimmed = rawSearch.trim()
  if (trimmed.length < MIN_TEXT_SEARCH_LENGTH) return false
  return /[a-zA-Z0-9]{2,}/.test(trimmed)
}

export const buildTextSearchFilter = (rawSearch: string): Record<string, unknown> => ({
  $text: { $search: rawSearch.trim() },
})

export const buildRegexSearchFilter = (rawSearch: string): Record<string, unknown> => {
  const regex = { $regex: escapeRegex(rawSearch.trim()), $options: 'i' }
  return {
    $or: [
      { title: regex },
      { patternTag: regex },
      { companies: regex },
      { description: regex },
    ],
  }
}
