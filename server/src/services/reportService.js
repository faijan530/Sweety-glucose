const prisma = require('../config/prisma');
const env = require('../config/env');
const {
  buildReportCacheKey,
  getCachedReport,
  setCachedReport,
} = require('./cacheService');
const {
  parseUtcDate,
  formatDateOnly,
  getMonthStartDate,
  getMonthRange,
  getPreviousMonthRange,
} = require('../utils/dateUtils');
const { TIME_SLOTS } = require('../validators/readingValidator');
const { formatReading } = require('./readingService');

function roundToOneDecimal(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

async function withReportCache({
  reportType,
  userId,
  dateStr,
  ttlSeconds,
  fetcher,
}) {
  const cacheKey = buildReportCacheKey(reportType, userId, dateStr);
  const cached = await getCachedReport(cacheKey);
  if (cached) {
    return cached;
  }

  const report = await fetcher();
  await setCachedReport(cacheKey, userId, report, ttlSeconds);
  return report;
}

async function getRangeSummary(userId, startDate, endDate) {
  const aggregate = await prisma.glucoseReading.aggregate({
    where: {
      userId,
      readingDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    _count: { _all: true },
    _max: { value: true },
    _min: { value: true },
    _avg: { value: true },
  });

  const totalReadings = aggregate._count._all;
  if (totalReadings === 0) {
    return {
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  return {
    totalReadings,
    highest: aggregate._max.value,
    lowest: aggregate._min.value,
    average: roundToOneDecimal(aggregate._avg.value),
  };
}

async function getDailyReport(userId, dateStr) {
  return withReportCache({
    reportType: 'daily',
    userId,
    dateStr,
    ttlSeconds: env.cacheTtlDaily,
    fetcher: async () => {
      const targetDate = parseUtcDate(dateStr);

      const readings = await prisma.glucoseReading.findMany({
        where: {
          userId,
          readingDate: targetDate,
        },
      });

      readings.sort(
        (a, b) =>
          TIME_SLOTS.indexOf(a.timeSlot) - TIME_SLOTS.indexOf(b.timeSlot)
      );

      if (readings.length === 0) {
        return {
          date: dateStr,
          totalReadings: 0,
          highest: null,
          lowest: null,
          average: null,
          readings: [],
        };
      }

      const values = readings.map((r) => r.value);
      const sum = values.reduce((acc, val) => acc + val, 0);

      return {
        date: dateStr,
        totalReadings: readings.length,
        highest: Math.max(...values),
        lowest: Math.min(...values),
        average: roundToOneDecimal(sum / readings.length),
        readings: readings.map(formatReading),
      };
    },
  });
}

async function getMonthToDateReport(userId, dateStr) {
  return withReportCache({
    reportType: 'month-to-date',
    userId,
    dateStr,
    ttlSeconds: env.cacheTtlMtd,
    fetcher: async () => {
      const startDate = getMonthStartDate(dateStr);
      const endDate = parseUtcDate(dateStr);
      const summary = await getRangeSummary(userId, startDate, endDate);

      return {
        startDate: formatDateOnly(startDate),
        endDate: dateStr,
        ...summary,
      };
    },
  });
}

async function getPreviousMonthReport(userId, dateStr) {
  return withReportCache({
    reportType: 'monthly',
    userId,
    dateStr,
    ttlSeconds: env.cacheTtlMonthly,
    fetcher: async () => {
      const { year, month, startDate, endDate } =
        getPreviousMonthRange(dateStr);
      const summary = await getRangeSummary(userId, startDate, endDate);

      return {
        year,
        month,
        startDate: formatDateOnly(startDate),
        endDate: formatDateOnly(endDate),
        ...summary,
      };
    },
  });
}

async function getMonthlyTrendReport(userId, monthStr) {
  const { startDate, endDate } = getMonthRange(monthStr);

  const grouped = await prisma.glucoseReading.groupBy({
    by: ['readingDate'],
    where: {
      userId,
      readingDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    _avg: { value: true },
    _count: { _all: true },
    orderBy: { readingDate: 'asc' },
  });

  const points = grouped.map((row) => ({
    date: formatDateOnly(row.readingDate),
    average: roundToOneDecimal(row._avg.value),
    readingCount: row._count._all,
  }));

  return {
    month: monthStr,
    startDate: formatDateOnly(startDate),
    endDate: formatDateOnly(endDate),
    points,
  };
}

module.exports = {
  getDailyReport,
  getMonthToDateReport,
  getPreviousMonthReport,
  getMonthlyTrendReport,
};
