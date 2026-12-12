const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { formatDateOnly, getMonthRange } = require('../utils/dateUtils');
const { exportJobPayloadSchema } = require('../validators/exportValidator');

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(readings) {
  const header = 'Date,Time Slot,Glucose (mg/dL)';
  const rows = readings.map((reading) =>
    [
      escapeCsvCell(formatDateOnly(reading.readingDate)),
      escapeCsvCell(reading.timeSlot),
      escapeCsvCell(reading.value),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

async function cleanupExpiredExports(
  exportDir = env.exportDir,
  maxAgeMs = env.exportFileTtlMs
) {
  try {
    const entries = await fs.readdir(exportDir, { withFileTypes: true });
    const now = Date.now();
    let removedCount = 0;

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.csv')) {
        continue;
      }

      const fullPath = path.join(exportDir, entry.name);
      const stats = await fs.stat(fullPath);
      if (now - stats.mtimeMs >= maxAgeMs) {
        await fs.unlink(fullPath);
        removedCount += 1;
      }
    }

    return removedCount;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return 0;
    }
    throw err;
  }
}

async function processMonthlyExportJob(job, options = {}) {
  const { userId, month } = exportJobPayloadSchema.parse(job.data);
  const exportDir = options.exportDir || env.exportDir;
  const maxAgeMs = options.maxAgeMs ?? env.exportFileTtlMs;

  const { startDate, endDate } = getMonthRange(month);

  const readings = await prisma.glucoseReading.findMany({
    where: {
      userId,
      readingDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: [{ readingDate: 'asc' }, { timeSlot: 'asc' }],
  });

  await fs.mkdir(exportDir, { recursive: true });

  const safeJobId = String(job.id || 'job').replace(/[^a-zA-Z0-9_-]/g, '');
  const uniqueSuffix = crypto.randomUUID().slice(0, 8);
  const fileName = `export-${month}-${safeJobId}-${uniqueSuffix}.csv`;
  const targetPath = path.join(exportDir, fileName);

  const csvContent = buildCsvContent(readings);
  await fs.writeFile(targetPath, csvContent, 'utf8');

  try {
    await cleanupExpiredExports(exportDir, maxAgeMs);
  } catch {
    // Cleanup failures should not fail a completed export
  }

  return {
    fileName,
    rowCount: readings.length,
    month,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = {
  escapeCsvCell,
  buildCsvContent,
  cleanupExpiredExports,
  processMonthlyExportJob,
};
