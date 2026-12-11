export const TIME_SLOT_OPTIONS = [
  { value: 'MORNING_FASTING', label: 'Morning Fasting' },
  { value: 'AFTER_BREAKFAST', label: 'After Breakfast' },
  { value: 'AFTER_LUNCH', label: 'After Lunch' },
  { value: 'AFTER_DINNER', label: 'After Dinner' },
];

const SLOT_LABEL_MAP = Object.fromEntries(
  TIME_SLOT_OPTIONS.map((option) => [option.value, option.label])
);

export function getSlotLabel(timeSlot) {
  return SLOT_LABEL_MAP[timeSlot] || timeSlot;
}

export function getGlucoseBadgeClass(value) {
  if (value < 70) return 'bg-sky-50 text-sky-700 ring-sky-600/20';
  if (value <= 140) return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
  return 'bg-amber-50 text-amber-800 ring-amber-600/20';
}

export function getTodayDateString() {
  const timeZone = import.meta.env.VITE_APP_TIMEZONE || 'UTC';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function formatMonthYear(year, month) {
  if (!year || !month) return '';
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
