import { useState } from 'react';
import { getSlotLabel } from '../../utils/date';
import Button from '../common/Button';

export default function ReadingItem({
  reading,
  onEdit,
  onDelete,
  deleting = false,
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50">
      <td className="px-4 py-3 text-sm text-slate-700">{reading.date}</td>
      <td className="px-4 py-3 text-sm font-medium text-slate-900">
        {getSlotLabel(reading.timeSlot)}
      </td>
      <td className="px-4 py-3 text-sm font-semibold text-teal-700">
        {reading.value} mg/dL
      </td>
      <td className="px-4 py-3 text-right">
        <div className="inline-flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => onEdit(reading)}
            disabled={deleting}
          >
            Edit
          </Button>
          {confirming ? (
            <>
              <Button
                variant="danger"
                onClick={() => onDelete(reading.id)}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setConfirming(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              variant="danger"
              onClick={() => setConfirming(true)}
              disabled={deleting}
            >
              Delete
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
