import ReadingItem from './ReadingItem';

export default function ReadingList({
  readings,
  onEdit,
  onDelete,
  deletingId = null,
}) {
  if (readings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-700">
          No glucose readings found.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Add a reading using the form above or choose a different date filter.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              Date
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              Time Slot
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              Value
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
              Actions
            </th>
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
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
