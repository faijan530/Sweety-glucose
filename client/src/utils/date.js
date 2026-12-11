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

export function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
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
