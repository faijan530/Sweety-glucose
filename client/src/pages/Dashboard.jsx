import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import DailyGlucoseChart from '../components/reports/DailyGlucoseChart';
import DailyReadingList from '../components/reports/DailyReadingList';
import MonthlyGlucoseChart from '../components/reports/MonthlyGlucoseChart';
import ReportSummary from '../components/reports/ReportSummary';
import DoctorAccessPanel from '../components/patient/DoctorAccessPanel';
import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/api';
import {
  fetchDailyReport,
  fetchMonthlyTrend,
} from '../services/report.service';
import { getTodayDateString } from '../utils/date';

export default function Dashboard() {
  const { user } = useAuth();
  const today = getTodayDateString();
  const currentMonth = today.slice(0, 7);

  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [report, setReport] = useState(null);
  const [monthlyTrend, setMonthlyTrend] = useState(null);
  const [loading, setLoading] = useState(true);
  const [trendLoading, setTrendLoading] = useState(true);
  const [error, setError] = useState('');
  const [trendError, setTrendError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDailyReport(selectedDate);
        if (active) {
          setReport(data);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load daily summary'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [selectedDate]);

  useEffect(() => {
    let active = true;

    async function loadMonthlyTrend() {
      setTrendLoading(true);
      setTrendError('');
      try {
        const data = await fetchMonthlyTrend(selectedMonth);
        if (active) {
          setMonthlyTrend(data);
        }
      } catch (err) {
        if (active) {
          setTrendError(
            getApiErrorMessage(err, 'Failed to load monthly glucose trend')
          );
        }
      } finally {
        if (active) {
          setTrendLoading(false);
        }
      }
    }

    loadMonthlyTrend();
    return () => {
      active = false;
    };
  }, [selectedMonth]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/15">
            Patient Overview
          </span>
          <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daily blood glucose summary for{' '}
            <span className="font-semibold tabular-nums text-slate-800">
              {selectedDate}
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
          <div className="w-full sm:w-auto">
            <label htmlFor="dashboard-date" className="sr-only">
              Select date
            </label>
            <input
              id="dashboard-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || today)}
              className="w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <Link to="/readings" className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto">Manage Readings</Button>
            </Link>
            <Link to="/reports" className="w-full sm:w-auto">
              <Button variant="secondary" className="w-full sm:w-auto">
                View Reports
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <Loader text="Loading daily summary..." />
      ) : (
        <div className="space-y-6">
          <ReportSummary
            title="Daily Summary"
            subtitle={`Selected date: ${selectedDate}`}
            report={report}
          />
          <DailyReadingList readings={report?.readings || []} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DailyGlucoseChart
          readings={report?.readings || []}
          selectedDate={selectedDate}
          loading={loading}
          error={error}
        />

        <MonthlyGlucoseChart
          points={monthlyTrend?.points || []}
          selectedMonth={selectedMonth}
          maxMonth={currentMonth}
          onMonthChange={setSelectedMonth}
          loading={trendLoading}
          error={trendError}
        />
      </div>

      {user?.role !== 'DOCTOR' && <DoctorAccessPanel />}
    </div>
  );
}
