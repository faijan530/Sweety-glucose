import Pagination from '../common/Pagination';
import ReadingItem from './ReadingItem';

export default function ReadingList({
  readings,
  pagination = null,
  onPageChange,
  loading = false,
  onEdit,
  onDelete,
  deletingId = null,
  readOnly = false,
}) {
  if (readings.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 sm:p-12 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No glucose readings found.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {readOnly
              ? 'No readings matched this patient or date filter.'
              : 'Add a reading using the form above or choose a different date filter.'}
          </p>
        </div>

        {onPageChange && (
          <Pagination
            pagination={pagination}
            onPageChange={onPageChange}
            disabled={loading}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 md:hidden">
        {readings.map((reading) => (
          <ReadingItem
            key={reading.id}
            reading={reading}
            onEdit={onEdit}
            onDelete={onDelete}
            deleting={deletingId === reading.id}
            view="card"
            readOnly={readOnly}
          />
        ))}
      </div>

      <div className="hidden md:block overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <table className="min-w-full divide-y divide-slate-200/80">
          <thead className="bg-slate-50/80">
            <tr>
              <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Date
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Time Slot
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Value
              </th>
              {!readOnly && (
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="bg-white">
            {readings.map((reading) => (
              <ReadingItem
                key={reading.id}
                reading={reading}
                onEdit={onEdit}
                onDelete={onDelete}
                deleting={deletingId === reading.id}
                view="table"
                readOnly={readOnly}
              />
            ))}
          </tbody>
        </table>
      </div>

      {onPageChange && (
        <Pagination
          pagination={pagination}
          onPageChange={onPageChange}
          disabled={loading}
        />
      )}
    </div>
  );
}
