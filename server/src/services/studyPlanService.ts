import { STUDY_PLANS } from '../constants/studyPlans'
import { findPublishedCodingSummaries } from '../repositories/problemRepository'
import { getOrLoadCatalogCache } from '../utils/catalogCache'

export const getStudyPlans = () =>
  getOrLoadCatalogCache('studyPlans', async () => {
    const ids = STUDY_PLANS.flatMap((plan) => plan.stages.flatMap((stage) => [...stage.problemIds]))
    const problems = new Map((await findPublishedCodingSummaries(ids)).map((problem) => [problem.id, problem]))

    return STUDY_PLANS.map(({ stages, ...plan }) => ({
      ...plan,
      stages: stages.map(({ problemIds, ...stage }) => ({
        ...stage,
        problems: problemIds.flatMap((id) => {
          const problem = problems.get(id)
          return problem ? [problem] : []
        }),
      })).filter((stage) => stage.problems.length > 0),
    }))
  })
