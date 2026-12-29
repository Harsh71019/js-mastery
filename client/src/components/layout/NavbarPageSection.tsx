import React from 'react'
import { useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Code2,
  CalendarDays,
  ListChecks,
  HelpCircle,
  BookOpen,
  BarChart2,
  Timer,
} from 'lucide-react'
import { CATEGORIES } from '@/data/categories'
import { PillNav, type PillNavItem } from '@/components/bits'
import { TechnicalBreadcrumbs } from '@/components/ui/TechnicalBreadcrumbs'

interface NavbarPageSectionProps {
  readonly categorySlug: string | undefined
}

const getCategoryTitle = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.title ?? slug

const TOP_NAV_ITEMS: readonly PillNavItem[] = [
  { to: '/', label: 'Home', icon: <LayoutDashboard size={13} /> },
  { to: '/problems', label: 'Problems', icon: <Code2 size={13} /> },
  { to: '/mock-interview', label: 'Mock', icon: <Timer size={13} /> },
  { to: '/daily', label: 'Daily', icon: <CalendarDays size={13} /> },
  { to: '/study-plans', label: 'Plans', icon: <ListChecks size={13} /> },
  { to: '/quiz', label: 'Quiz', icon: <HelpCircle size={13} /> },
  { to: '/insights', label: 'Insights', icon: <BookOpen size={13} /> },
  { to: '/progress', label: 'Progress', icon: <BarChart2 size={13} /> },
]

export const NavbarPageSection = ({
  categorySlug,
}: NavbarPageSectionProps): React.JSX.Element => {
  const location = useLocation()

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

  return (
    <div className="hidden lg:flex items-center min-w-0">
      <PillNav items={TOP_NAV_ITEMS} activePath={location.pathname} />
    </div>
  )
}
