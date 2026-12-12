import { getSlotLabel } from './date';

export function transformDailyChartData(readings = []) {
  if (!Array.isArray(readings)) {
    return [];
  }

  return readings.map((reading) => ({
    date: reading.date,
    timeSlot: reading.timeSlot,
    slotLabel: getSlotLabel(reading.timeSlot),
    value: reading.value,
  }));
}

export function transformMonthlyChartData(points = []) {
  if (!Array.isArray(points)) {
    return [];
  }

  return points.map((point) => ({
    date: point.date,
    shortDate: point.date.slice(5),
    average: point.average,
    readingCount: point.readingCount,
  }));
}
