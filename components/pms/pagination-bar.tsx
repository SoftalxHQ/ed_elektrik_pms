"use client"

const MAX_PAGE_BUTTONS = 5

export function visiblePageNumbers(current: number, pageCount: number, max = MAX_PAGE_BUTTONS) {
  if (pageCount <= max) {
    return Array.from({ length: Math.max(0, pageCount) }, (_, index) => index + 1)
  }
  const half = Math.floor(max / 2)
  let start = Math.max(1, current - half)
  let end = start + max - 1
  if (end > pageCount) {
    end = pageCount
    start = end - max + 1
  }
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

export function PaginationBar({
  page,
  pageCount,
  onPageChange,
  detail,
  className,
}: {
  page: number
  pageCount: number
  onPageChange: (page: number) => void
  detail?: string
  className?: string
}) {
  if (pageCount <= 1) return null
  const pages = visiblePageNumbers(page, pageCount)
  return (
    <nav className={`flex flex-wrap items-center justify-between gap-3 ${className ?? ""}`} aria-label="Pagination">
      <p className="text-[11px] text-[#737A75]">Page {page} of {pageCount}{detail ? ` · ${detail}` : ""}</p>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" className="button-secondary !min-h-8" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        {pages.map((number) => (
          <button
            key={number}
            type="button"
            aria-current={number === page ? "page" : undefined}
            className={number === page ? "button-primary !min-h-8 !min-w-8 px-2.5" : "button-secondary !min-h-8 !min-w-8 px-2.5"}
            onClick={() => onPageChange(number)}
          >
            {number}
          </button>
        ))}
        <button type="button" className="button-secondary !min-h-8" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </nav>
  )
}
