import { useEffect, useState } from 'react';
import { TIME_SLOT_OPTIONS, getTodayDateString } from '../../utils/date';
import { validateReading } from '../../utils/validation';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import Input from '../common/Input';

export default function ReadingForm({
  initialData = null,
  defaultDate = '',
  onSubmit,
  onCancel,
  submitting = false,
  apiError = '',
}) {
  const today = getTodayDateString();
  const isEditing = Boolean(initialData);

  const [date, setDate] = useState(
    initialData?.date || defaultDate || today
  );
  const [timeSlot, setTimeSlot] = useState(
    initialData?.timeSlot || TIME_SLOT_OPTIONS[0].value
  );
  const [value, setValue] = useState(
    initialData?.value !== undefined ? String(initialData.value) : ''
  );
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setDate(initialData?.date || defaultDate || today);
    setTimeSlot(initialData?.timeSlot || TIME_SLOT_OPTIONS[0].value);
    setValue(
      initialData?.value !== undefined ? String(initialData.value) : ''
    );
    setErrors({});
  }, [initialData, defaultDate, today]);

  async function handleSubmit(event) {
    event.preventDefault();

    const validation = validateReading({ date, timeSlot, value });
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const saved = await onSubmit({
      date,
      timeSlot,
      value: Number(value),
    });

    if (saved && !isEditing) {
      setValue('');
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">
          {isEditing ? 'Edit Glucose Reading' : 'Add Glucose Reading'}
        </h2>
        {isEditing && onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>

      <ErrorMessage message={apiError} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          id="reading-date"
          label="Date"
          type="date"
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          error={errors.date}
        />

        <div className="space-y-1">
          <label
            htmlFor="reading-slot"
            className="block text-sm font-medium text-slate-700"
          >
            Time Slot
          </label>
          <select
            id="reading-slot"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
              errors.timeSlot
                ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-300 focus:border-teal-600 focus:ring-teal-200'
            }`}
          >
            {TIME_SLOT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.timeSlot && (
            <p className="text-xs text-rose-600">{errors.timeSlot}</p>
          )}
        </div>

        <Input
          id="reading-value"
          label="Glucose Value (mg/dL)"
          type="number"
          min="40"
          max="600"
          step="1"
          placeholder="e.g. 110"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={errors.value}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting
            ? isEditing
              ? 'Updating...'
              : 'Saving...'
            : isEditing
              ? 'Update Reading'
              : 'Add Reading'}
        </Button>
      </div>
    </form>
  );
}
