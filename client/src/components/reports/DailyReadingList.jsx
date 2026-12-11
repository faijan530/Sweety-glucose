import { getGlucoseBadgeClass, getSlotLabel } from '../../utils/date';

export default function DailyReadingList({ readings = [] }) {
  if (readings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
        <p className="text-sm font-semibold text-slate-700">
          No individual readings recorded for this date.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Use Manage Readings to log fasting or post-meal glucose values.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold tracking-tight text-slate-900">
          Individual Readings by Time Slot
        </h3>
        <span className="text-xs text-slate-400">Meal order</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {readings.map((reading) => (
          <li
            key={reading.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {getSlotLabel(reading.timeSlot)}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 ${getGlucoseBadgeClass(
                reading.value
              )}`}
            >
              {reading.value} mg/dL
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
