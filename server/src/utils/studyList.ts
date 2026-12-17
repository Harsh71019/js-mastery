export const MAX_CUSTOM_STUDY_LISTS = 50
export const MAX_PROBLEMS_PER_LIST = 500

export const dedupeProblemIds = (ids: readonly string[]): string[] => {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const raw of ids) {
    const id = raw.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    unique.push(id)
  }
  return unique
}

export const orderProblemsByIds = <T extends { id: string }>(
  problems: readonly T[],
  orderedIds: readonly string[],
): T[] => {
  const byId = new Map<string, T>()
  for (const problem of problems) {
    byId.set(problem.id, problem)
  }
  const ordered: T[] = []
  for (const id of orderedIds) {
    const match = byId.get(id)
    if (match) ordered.push(match)
  }
  return ordered
}

export const resolveProblemIdFilter = (
  listProblemIds: readonly string[] | null,
  status: string | undefined,
  solvedIds: readonly string[],
): Record<string, unknown> | undefined => {
  const solvedSet = new Set(solvedIds)

  if (listProblemIds !== null) {
    if (status === 'solved') {
      return { $in: listProblemIds.filter((id) => solvedSet.has(id)) }
    }
    if (status === 'unsolved') {
      return { $in: listProblemIds.filter((id) => !solvedSet.has(id)) }
    }
    return { $in: [...listProblemIds] }
  }

  if (status === 'solved') return { $in: [...solvedIds] }
  if (status === 'unsolved') return { $nin: [...solvedIds] }
  return undefined
}
