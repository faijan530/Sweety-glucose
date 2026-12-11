import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import DailyReadingList from '../components/reports/DailyReadingList';
import ReportSummary from '../components/reports/ReportSummary';
import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/api';
import { fetchDailyReport } from '../services/report.service';
import { getTodayDateString } from '../utils/date';

export default function Dashboard() {
  const { user } = useAuth();
  const today = getTodayDateString();

  const [selectedDate, setSelectedDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Daily blood glucose overview for{' '}
            <span className="font-medium text-slate-800">{selectedDate}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="dashboard-date" className="sr-only">
              Select date
            </label>
            <input
              id="dashboard-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || today)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
          </div>
          <Link to="/readings">
            <Button>Manage Readings</Button>
          </Link>
          <Link to="/reports">
            <Button variant="secondary">View Reports</Button>
          </Link>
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
    </div>
  );
}
