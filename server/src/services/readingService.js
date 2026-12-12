const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { parseUtcDate, formatDateOnly } = require('../utils/dateUtils');
const { DEFAULT_PAGE, DEFAULT_LIMIT } = require('../validators/readingValidator');
const { invalidateUserReportCache } = require('./cacheService');

function formatReading(reading) {
  return {
    id: reading.id,
    userId: reading.userId,
    date: formatDateOnly(reading.readingDate),
    timeSlot: reading.timeSlot,
    value: reading.value,
    createdAt: reading.createdAt,
    updatedAt: reading.updatedAt,
  };
}

async function findOwnedReading(db, id, userId) {
  const reading = await db.glucoseReading.findUnique({
    where: { id },
  });

  if (!reading) {
    throw new AppError('Reading not found', 404);
  }

  if (reading.userId !== userId) {
    throw new AppError('You do not have permission to access this reading', 403);
  }

  return reading;
}

async function createReading(userId, { date, timeSlot, value }) {
  try {
    const reading = await prisma.glucoseReading.create({
      data: {
        userId,
        readingDate: parseUtcDate(date),
        timeSlot,
        value,
      },
    });

    await invalidateUserReportCache(userId);
    return formatReading(reading);
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(
        'A reading for this date and time slot already exists',
        409
      );
    }
    throw err;
  }
}

async function listReadings(userId, filters = {}) {
  const where = { userId };

  if (filters.date) {
    where.readingDate = parseUtcDate(filters.date);
  } else if (filters.from || filters.to) {
    where.readingDate = {};
    if (filters.from) {
      where.readingDate.gte = parseUtcDate(filters.from);
    }
    if (filters.to) {
      where.readingDate.lte = parseUtcDate(filters.to);
    }
  }

  if (filters.timeSlot) {
    where.timeSlot = filters.timeSlot;
  }

  const currentPage = filters.page ?? DEFAULT_PAGE;
  const limit = filters.limit ?? DEFAULT_LIMIT;
  const skip = (currentPage - 1) * limit;

  const [readings, totalItems] = await Promise.all([
    prisma.glucoseReading.findMany({
      where,
      orderBy: [{ readingDate: 'desc' }, { timeSlot: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.glucoseReading.count({ where }),
  ]);

  const totalPages = Math.ceil(totalItems / limit);

  return {
    readings: readings.map(formatReading),
    pagination: {
      currentPage,
      limit,
      totalItems,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    },
  };
}

async function getReadingById(userId, id) {
  const reading = await findOwnedReading(prisma, id, userId);
  return formatReading(reading);
}

async function updateReading(userId, id, { date, timeSlot, value }) {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await findOwnedReading(tx, id, userId);

      const data = {};
      if (date !== undefined) {
        data.readingDate = parseUtcDate(date);
      }
      if (timeSlot !== undefined) {
        data.timeSlot = timeSlot;
      }
      if (value !== undefined) {
        data.value = value;
      }

      return tx.glucoseReading.update({
        where: { id },
        data,
      });
    });

    await invalidateUserReportCache(userId);
    return formatReading(updated);
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(
        'A reading for this date and time slot already exists',
        409
      );
    }
    throw err;
  }
}

async function deleteReading(userId, id) {
  await prisma.$transaction(async (tx) => {
    await findOwnedReading(tx, id, userId);
    await tx.glucoseReading.delete({ where: { id } });
  });
  await invalidateUserReportCache(userId);
}

module.exports = {
  formatReading,
  createReading,
  listReadings,
  getReadingById,
  updateReading,
  deleteReading,
};
