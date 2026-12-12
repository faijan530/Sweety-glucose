import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../services/api';
import {
  downloadExportCsv,
  fetchExportStatus,
  requestMonthlyExport,
} from '../../services/report.service';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';

const STATUS_BADGES = {
  queued: 'bg-slate-100 text-slate-700 ring-slate-300',
  processing: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const STATUS_LABELS = {
  queued: 'Queued',
  processing: 'Processing...',
  completed: 'Completed',
  failed: 'Failed',
};

export default function MonthlyExportCard({ defaultMonth, maxMonth }) {
  const [exportMonth, setExportMonth] = useState(defaultMonth);
  const [job, setJob] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setExportMonth(defaultMonth);
  }, [defaultMonth]);

  useEffect(() => {
    if (!job || (job.status !== 'queued' && job.status !== 'processing')) {
      return undefined;
    }

    let active = true;
    const timer = setInterval(async () => {
      try {
        const updated = await fetchExportStatus(job.jobId);
        if (active) {
          setJob(updated);
          if (updated.status === 'failed' && updated.failedReason) {
            setError(updated.failedReason);
          }
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to check export status'));
          setJob((prev) => (prev ? { ...prev, status: 'failed' } : null));
        }
      }
    }, 1500);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job]);

  async function handleStartExport() {
    setError('');
    setRequesting(true);
    try {
      const created = await requestMonthlyExport(exportMonth);
      setJob(created);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to start monthly export'));
    } finally {
      setRequesting(false);
    }
  }

  async function handleDownload() {
    if (!job?.jobId) return;
    setError('');
    setDownloading(true);
    try {
      await downloadExportCsv(job.jobId, job.month || exportMonth);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to download CSV file'));
    } finally {
      setDownloading(false);
    }
  }

  const isPolling = job?.status === 'queued' || job?.status === 'processing';

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            Monthly CSV Export
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Generate and download a CSV of your glucose readings for any month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="export-month" className="sr-only">
            Export month
          </label>
          <input
            id="export-month"
            type="month"
            max={maxMonth}
            value={exportMonth}
            onChange={(e) => setExportMonth(e.target.value || maxMonth)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />

          <Button
            onClick={handleStartExport}
            disabled={requesting || isPolling}
          >
            {requesting
              ? 'Starting...'
              : isPolling
                ? 'Exporting...'
                : 'Export Monthly CSV'}
          </Button>
        </div>
      </div>

      <ErrorMessage message={error} />

      {job && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                STATUS_BADGES[job.status] || STATUS_BADGES.queued
              }`}
            >
              {STATUS_LABELS[job.status] || job.status}
            </span>
            <span className="text-xs font-medium text-slate-600">
              Month: <strong className="text-slate-800">{job.month}</strong>
              {job.status === 'completed' && job.rowCount !== null && (
                <> · {job.rowCount} {job.rowCount === 1 ? 'reading' : 'readings'}</>
              )}
            </span>
          </div>

          {job.status === 'completed' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownload}
              disabled={downloading}
            >
              {downloading ? 'Downloading...' : 'Download CSV'}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
