import Button from './Button';

export default function Pagination({
  pagination,
  onPageChange,
  disabled = false,
}) {
  if (!pagination || pagination.totalItems === 0) {
    return null;
  }

  const {
    currentPage,
    totalPages,
    totalItems,
    hasPreviousPage,
    hasNextPage,
  } = pagination;

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-sm ring-1 ring-slate-900/5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-xs font-medium text-slate-500 text-center sm:text-left">
        Page{' '}
        <span className="font-bold tabular-nums text-slate-900">
          {currentPage}
        </span>{' '}
        of{' '}
        <span className="font-bold tabular-nums text-slate-900">
          {totalPages}
        </span>{' '}
        <span className="text-slate-400">
          ({totalItems} {totalItems === 1 ? 'reading' : 'readings'})
        </span>
      </p>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!hasPreviousPage || disabled}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!hasNextPage || disabled}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
