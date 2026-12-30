import { Button } from '@/components/ui/Button'
import type { Pagination } from '@/types/problem'

interface ProblemPaginationProps {
  readonly pagination: Pagination
  readonly onPageChange: (page: number) => void
}

export const ProblemPagination = ({ pagination, onPageChange }: ProblemPaginationProps) => {
  const { page, totalPages } = pagination
  if (totalPages <= 1) return null

  const changePage = (nextPage: number) => {
    onPageChange(nextPage)
    window.scrollTo(0, 0)
  }

  return (
    <nav aria-label="Problem pages" className="glass-card mt-3 flex flex-wrap items-center justify-between gap-2 rounded-full px-4 py-2 sm:px-5">
      <span className="text-xs text-foreground-muted font-geist">Page {page} of {totalPages}</span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page === 1}
          onClick={() => changePage(page - 1)}
          className="min-h-11 px-4 sm:min-h-0 sm:px-3"
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => changePage(page + 1)}
          className="min-h-11 px-4 sm:min-h-0 sm:px-3"
        >
          Next
        </Button>
      </div>
    </nav>
  )
}
