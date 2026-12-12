import { useEffect, useState } from 'react';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import DailyReadingList from '../components/reports/DailyReadingList';
import MonthlyExportCard from '../components/reports/MonthlyExportCard';
import ReportSummary from '../components/reports/ReportSummary';
import { getApiErrorMessage } from '../services/api';
import {
  fetchDailyReport,
  fetchMonthToDateReport,
  fetchMonthlyReport,
} from '../services/report.service';
import { formatMonthYear, getTodayDateString } from '../utils/date';

export default function Reports() {
  const today = getTodayDateString();

  const [selectedDate, setSelectedDate] = useState(today);
  const [dailyReport, setDailyReport] = useState(null);
  const [mtdReport, setMtdReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError('');
      try {
        const [daily, mtd, monthly] = await Promise.all([
          fetchDailyReport(selectedDate),
          fetchMonthToDateReport(selectedDate),
          fetchMonthlyReport(selectedDate),
        ]);

        if (active) {
          setDailyReport(daily);
          setMtdReport(mtd);
          setMonthlyReport(monthly);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load reports'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadReports();
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const previousMonthLabel = monthlyReport
    ? `${formatMonthYear(monthlyReport.year, monthlyReport.month)} (${monthlyReport.startDate} to ${monthlyReport.endDate})`
    : '';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/15">
            Analytics
          </span>
          <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Glucose Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daily, month-to-date, and previous-month summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <label
            htmlFor="report-date"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Reference date:
          </label>
          <input
            id="report-date"
            type="date"
            max={today}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || today)}
            className="flex-1 sm:flex-initial rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />
        </div>
      </div>

      <ErrorMessage message={error} />

      <MonthlyExportCard
        defaultMonth={selectedDate.slice(0, 7)}
        maxMonth={today.slice(0, 7)}
      />

      {loading ? (
        <Loader text="Loading reports..." />
      ) : (
        <div className="space-y-6">
          <ReportSummary
            title="Daily Report"
            subtitle={`Date: ${dailyReport?.date || selectedDate}`}
            report={dailyReport}
          />

          <DailyReadingList readings={dailyReport?.readings || []} />

          <ReportSummary
            title="Month-to-Date Report"
            subtitle={
              mtdReport
                ? `${mtdReport.startDate} to ${mtdReport.endDate}`
                : ''
            }
            report={mtdReport}
          />

          <ReportSummary
            title="Previous Month Report"
            subtitle={previousMonthLabel}
            report={monthlyReport}
          />
        </div>
      )}
    </div>
  );
}
