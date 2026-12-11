import { getSlotLabel } from '../../utils/date';

export default function DailyReadingList({ readings = [] }) {
  if (readings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
        No individual readings recorded for this date.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-3">
        Individual Readings by Time Slot
      </h3>
      <ul className="divide-y divide-slate-100">
        {readings.map((reading) => (
          <li
            key={reading.id}
            className="flex items-center justify-between py-2.5 text-sm"
          >
            <span className="font-medium text-slate-700">
              {getSlotLabel(reading.timeSlot)}
            </span>
            <span className="font-semibold text-teal-700">
              {reading.value} mg/dL
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
