const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { getExportQueue } = require('../jobs/exportQueue');

function mapBullState(rawState) {
  if (rawState === 'completed') return 'completed';
  if (rawState === 'failed') return 'failed';
  if (rawState === 'active') return 'processing';
  return 'queued';
}

function resolveQueue(queueOverride) {
  const queue = queueOverride || getExportQueue();
  if (!queue) {
    throw new AppError('Background export service is unavailable', 503);
  }
  return queue;
}

async function findOwnedJob(queue, jobId, userId) {
  const job = await queue.getJob(jobId);

  if (!job) {
    throw new AppError('Export job not found', 404);
  }

  if (job.data?.userId !== userId) {
    throw new AppError(
      'You do not have permission to access this export',
      403
    );
  }

  return job;
}

async function requestMonthlyExport(userId, month, options = {}) {
  const queue = resolveQueue(options.queue);

  try {
    const activeJobs = await queue.getJobs(['waiting', 'active', 'delayed']);
    const existing = activeJobs.find(
      (job) => job.data?.userId === userId && job.data?.month === month
    );

    if (existing) {
      const state = mapBullState(await existing.getState());
      return {
        jobId: String(existing.id),
        status: state,
        month,
      };
    }

    const job = await queue.add('monthly-csv', { userId, month });
    return {
      jobId: String(job.id),
      status: 'queued',
      month,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Background export service is unavailable', 503);
  }
}

async function getExportStatus(userId, jobId, options = {}) {
  const queue = resolveQueue(options.queue);

  try {
    const job = await findOwnedJob(queue, jobId, userId);
    const rawState = await job.getState();
    const status = mapBullState(rawState);

    return {
      jobId: String(job.id),
      status,
      month: job.data.month,
      rowCount: status === 'completed' ? (job.returnvalue?.rowCount ?? 0) : null,
      createdAt: job.timestamp ? new Date(job.timestamp).toISOString() : null,
      completedAt: job.finishedOn
        ? new Date(job.finishedOn).toISOString()
        : null,
      failedReason:
        status === 'failed' ? job.failedReason || 'Export failed' : null,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Background export service is unavailable', 503);
  }
}

async function getExportDownloadInfo(userId, jobId, options = {}) {
  const queue = resolveQueue(options.queue);
  const exportDir = path.resolve(options.exportDir || env.exportDir);
  const maxAgeMs = options.maxAgeMs ?? env.exportFileTtlMs;

  let job;
  try {
    job = await findOwnedJob(queue, jobId, userId);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Background export service is unavailable', 503);
  }

  const rawState = await job.getState();
  if (rawState !== 'completed') {
    throw new AppError('Export is not ready for download', 409);
  }

  const fileName = path.basename(String(job.returnvalue?.fileName || ''));
  if (!fileName || !fileName.endsWith('.csv')) {
    throw new AppError('Export file is unavailable', 410);
  }

  const resolvedPath = path.resolve(exportDir, fileName);
  if (!resolvedPath.startsWith(exportDir + path.sep)) {
    throw new AppError('Invalid export reference', 400);
  }

  try {
    const stats = await fs.stat(resolvedPath);
    if (Date.now() - stats.mtimeMs >= maxAgeMs) {
      await fs.unlink(resolvedPath).catch(() => {});
      throw new AppError('Export file has expired', 410);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Export file has expired or been removed', 410);
  }

  return {
    filePath: resolvedPath,
    downloadName: `sweety-glucose-${job.data.month}.csv`,
  };
}

module.exports = {
  requestMonthlyExport,
  getExportStatus,
  getExportDownloadInfo,
};
