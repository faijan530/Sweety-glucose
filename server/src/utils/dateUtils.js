const env = require('../config/env');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function isValidMonthString(monthStr) {
  return typeof monthStr === 'string' && MONTH_REGEX.test(monthStr);
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parseUtcDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function getTodayDateString(timeZone = env.appTimezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function isFutureDate(dateStr) {
  return dateStr > getTodayDateString();
}

function getMonthStartDate(dateStr) {
  const [year, month] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

function getMonthRange(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 0));

  return {
    year,
    month,
    startDate,
    endDate,
  };
}

function getCurrentMonthString(timeZone = env.appTimezone) {
  return getTodayDateString(timeZone).slice(0, 7);
}

function getPreviousMonthRange(dateStr) {
  const [year, month] = dateStr.split('-').map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const startDate = new Date(Date.UTC(prevYear, prevMonth - 1, 1));
  const endDate = new Date(Date.UTC(prevYear, prevMonth, 0));

  return {
    year: prevYear,
    month: prevMonth,
    startDate,
    endDate,
  };
}

module.exports = {
  isValidDateString,
  isValidMonthString,
  parseUtcDate,
  formatDateOnly,
  getTodayDateString,
  getCurrentMonthString,
  isFutureDate,
  getMonthStartDate,
  getMonthRange,
  getPreviousMonthRange,
};
