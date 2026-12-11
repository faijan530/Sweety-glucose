import { useEffect, useState } from 'react';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import DailyReadingList from '../components/reports/DailyReadingList';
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Glucose Reports</h1>
          <p className="text-sm text-slate-600">
            Daily, month-to-date, and previous-month summaries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-date" className="text-sm text-slate-600">
            Reference date:
          </label>
          <input
            id="report-date"
            type="date"
            max={today}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || today)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
          />
        </div>
      </div>

      <ErrorMessage message={error} />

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
