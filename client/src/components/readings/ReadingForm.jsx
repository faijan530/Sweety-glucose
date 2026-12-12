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

  const [date, setDate] = useState(initialData?.date || defaultDate || today);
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
      className={`rounded-2xl bg-white p-4 sm:p-6 shadow-sm space-y-5 transition-all ${
        isEditing
          ? 'ring-2 ring-teal-500/40'
          : 'ring-1 ring-slate-900/5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            {isEditing ? 'Edit Glucose Reading' : 'Add Glucose Reading'}
          </h2>
          {isEditing && (
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 ring-1 ring-teal-600/15">
              Editing
            </span>
          )}
        </div>
        {isEditing && onCancel && (
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel Edit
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

        <div className="space-y-1.5">
          <label
            htmlFor="reading-slot"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Time Slot
          </label>
          <select
            id="reading-slot"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className={`w-full rounded-xl border bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition-all focus:bg-white focus:outline-none focus:ring-3 ${
              errors.timeSlot
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                : 'border-slate-200 hover:border-slate-300 focus:border-teal-600 focus:ring-teal-600/15'
            }`}
          >
            {TIME_SLOT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.timeSlot && (
            <p className="text-xs font-medium text-rose-600">
              {errors.timeSlot}
            </p>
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
          className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          One reading per slot per day · Enter a single whole number between 40 and 600 (e.g. 110).
        </p>
        <Button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto"
        >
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
