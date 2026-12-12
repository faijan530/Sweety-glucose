import { useState } from 'react';
import { getGlucoseBadgeClass, getSlotLabel } from '../../utils/date';
import Button from '../common/Button';

export default function ReadingItem({
  reading,
  onEdit,
  onDelete,
  deleting = false,
  view = 'table',
  readOnly = false,
}) {
  const [confirming, setConfirming] = useState(false);

  const actionControls = (
    <div className="inline-flex flex-wrap items-center justify-end gap-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => onEdit(reading)}
        disabled={deleting}
      >
        Edit
      </Button>
      {confirming ? (
        <>
          <Button
            variant="danger"
            size="sm"
            onClick={() => onDelete(reading.id)}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Confirm'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirming(false)}
            disabled={deleting}
          >
            Cancel
          </Button>
        </>
      ) : (
        <Button
          variant="danger"
          size="sm"
          onClick={() => setConfirming(true)}
          disabled={deleting}
        >
          Delete
        </Button>
      )}
    </div>
  );

  if (view === 'card') {
    return (
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold tabular-nums text-slate-500">
              {reading.date}
            </p>
            <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {getSlotLabel(reading.timeSlot)}
            </span>
          </div>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 ${getGlucoseBadgeClass(
              reading.value
            )}`}
          >
            {reading.value} mg/dL
          </span>
        </div>

        {!readOnly && (
          <div className="flex justify-end border-t border-slate-100 pt-3">
            {actionControls}
          </div>
        )}
      </div>
    );
  }

  return (
    <tr className="border-t border-slate-100 transition-colors hover:bg-slate-50/80">
      <td className="px-5 py-3.5 text-sm font-medium tabular-nums text-slate-700">
        {reading.date}
      </td>
      <td className="px-5 py-3.5 text-sm">
        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          {getSlotLabel(reading.timeSlot)}
        </span>
      </td>
      <td className="px-5 py-3.5 text-sm">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 ${getGlucoseBadgeClass(
            reading.value
          )}`}
        >
          {reading.value} mg/dL
        </span>
      </td>
      {!readOnly && (
        <td className="px-5 py-3.5 text-right">{actionControls}</td>
      )}
    </tr>
  );
}
