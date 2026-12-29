import React from 'react'
import { useLocation, useMatch } from 'react-router-dom'
import { CATEGORIES } from '@/data/categories'
import { TechnicalBreadcrumbs, type BreadcrumbItem } from '@/components/ui/TechnicalBreadcrumbs'

interface NavbarPageSectionProps {
  readonly categorySlug: string | undefined
}

const getCategoryTitle = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.title ?? slug

const ROUTE_BREADCRUMBS: Readonly<Record<string, readonly BreadcrumbItem[]>> = {
  '/': [{ label: 'Overview', path: '/' }, { label: 'Dashboard', active: true }],
  '/daily': [{ label: 'Overview', path: '/' }, { label: 'Daily Hub', active: true }],
  '/problems': [{ label: 'Practice', path: '/problems' }, { label: 'Problems', active: true }],
  '/mock-interview': [
    { label: 'Practice', path: '/problems' },
    { label: 'Mock / OA', active: true },
  ],
  '/study-plans': [{ label: 'Practice', path: '/problems' }, { label: 'Study Plans', active: true }],
  '/lists': [{ label: 'Practice', path: '/problems' }, { label: 'Study Lists', active: true }],
  '/quiz': [{ label: 'Practice', path: '/problems' }, { label: 'Quiz Hub', active: true }],
  '/review': [{ label: 'Practice', path: '/problems' }, { label: 'Review Queue', active: true }],
  '/patterns': [{ label: 'Knowledge', path: '/patterns' }, { label: 'Patterns', active: true }],
  '/insights': [{ label: 'Knowledge', path: '/insights' }, { label: 'Insights', active: true }],
  '/progress': [{ label: 'Telemetry', path: '/progress' }, { label: 'Progress', active: true }],
  '/stats': [{ label: 'Telemetry', path: '/stats' }, { label: 'Analytics', active: true }],
  '/telemetry': [{ label: 'Telemetry', path: '/telemetry' }, { label: 'Coding Lab', active: true }],
}

export const NavbarPageSection = ({
  categorySlug,
}: NavbarPageSectionProps): React.JSX.Element | null => {
  const location = useLocation()
  const patternMatch = useMatch('/patterns/:tag')
  const insightMatch = useMatch('/insights/:id')
  const mockSessionMatch = useMatch('/mock-interview/:sessionId')

  if (categorySlug !== undefined) {
    return (
      <div className="hidden lg:flex items-center min-w-0">
        <TechnicalBreadcrumbs
          items={[
            { label: 'Problems', path: '/problems' },
            { label: getCategoryTitle(categorySlug), active: true },
          ]}
        />
      </div>
    )
  }

  if (patternMatch?.params.tag) {
    return (
      <div className="hidden lg:flex items-center min-w-0">
        <TechnicalBreadcrumbs
          items={[
            { label: 'Patterns', path: '/patterns' },
            { label: decodeURIComponent(patternMatch.params.tag), active: true },
          ]}
        />
      </div>
    )
  }

  if (insightMatch?.params.id) {
    return (
      <div className="hidden lg:flex items-center min-w-0">
        <TechnicalBreadcrumbs
          items={[
            { label: 'Insights', path: '/insights' },
            { label: 'Article', active: true },
          ]}
        />
      </div>
    )
  }

  if (mockSessionMatch?.params.sessionId) {
    return (
      <div className="hidden lg:flex items-center min-w-0">
        <TechnicalBreadcrumbs
          items={[
            { label: 'Mock / OA', path: '/mock-interview' },
            { label: 'Timed Session', active: true },
          ]}
        />
      </div>
    )
  }

  const items = ROUTE_BREADCRUMBS[location.pathname]
  if (!items) return null

  return (
    <div className="hidden lg:flex items-center min-w-0">
      <TechnicalBreadcrumbs items={items} />
    </div>
  )
}
