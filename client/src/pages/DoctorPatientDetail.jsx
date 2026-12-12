import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import ReadingList from '../components/readings/ReadingList';
import DailyGlucoseChart from '../components/reports/DailyGlucoseChart';
import DailyReadingList from '../components/reports/DailyReadingList';
import MonthlyGlucoseChart from '../components/reports/MonthlyGlucoseChart';
import ReportSummary from '../components/reports/ReportSummary';
import { getApiErrorMessage } from '../services/api';
import {
  fetchPatientDailyReportForDoctor,
  fetchPatientMonthlyReportForDoctor,
  fetchPatientMonthlyTrendForDoctor,
  fetchPatientMonthToDateReportForDoctor,
  fetchPatientReadingsForDoctor,
} from '../services/doctor.service';
import { getTodayDateString } from '../utils/date';

const DEFAULT_PAGE_LIMIT = 10;

export default function DoctorPatientDetail() {
  const { patientId } = useParams();
  const today = getTodayDateString();
  const currentMonth = today.slice(0, 7);

  const [patient, setPatient] = useState(null);
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [filterDate, setFilterDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [dailyReport, setDailyReport] = useState(null);
  const [mtdReport, setMtdReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [monthlyTrend, setMonthlyTrend] = useState(null);

  const [readingsLoading, setReadingsLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [trendLoading, setTrendLoading] = useState(true);
  const [readingsError, setReadingsError] = useState('');
  const [reportsError, setReportsError] = useState('');
  const [trendError, setTrendError] = useState('');

  const loadReadings = useCallback(async () => {
    setReadingsLoading(true);
    setReadingsError('');
    try {
      const params = { page: currentPage, limit: DEFAULT_PAGE_LIMIT };
      if (filterDate) {
        params.date = filterDate;
      }
      const data = await fetchPatientReadingsForDoctor(patientId, params);
      setPatient(data.patient);
      setReadings(data.readings || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setReadingsError(
        getApiErrorMessage(err, 'Failed to load patient readings')
      );
      setReadings([]);
      setPagination(null);
    } finally {
      setReadingsLoading(false);
    }
  }, [patientId, currentPage, filterDate]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setReportsLoading(true);
      setReportsError('');
      try {
        const [dailyRes, mtdRes, monthlyRes] = await Promise.all([
          fetchPatientDailyReportForDoctor(patientId, selectedDate),
          fetchPatientMonthToDateReportForDoctor(patientId, selectedDate),
          fetchPatientMonthlyReportForDoctor(patientId, selectedDate),
        ]);
        if (active) {
          setPatient((prev) => prev || dailyRes.patient);
          setDailyReport(dailyRes.report);
          setMtdReport(mtdRes.report);
          setMonthlyReport(monthlyRes.report);
        }
      } catch (err) {
        if (active) {
          setReportsError(
            getApiErrorMessage(err, 'Failed to load patient reports')
          );
        }
      } finally {
        if (active) {
          setReportsLoading(false);
        }
      }
    }

    loadReports();
    return () => {
      active = false;
    };
  }, [patientId, selectedDate]);

  useEffect(() => {
    let active = true;

    async function loadTrend() {
      setTrendLoading(true);
      setTrendError('');
      try {
        const res = await fetchPatientMonthlyTrendForDoctor(
          patientId,
          selectedMonth
        );
        if (active) {
          setPatient((prev) => prev || res.patient);
          setMonthlyTrend(res.report);
        }
      } catch (err) {
        if (active) {
          setTrendError(
            getApiErrorMessage(err, 'Failed to load patient monthly trend')
          );
        }
      } finally {
        if (active) {
          setTrendLoading(false);
        }
      }
    }

    loadTrend();
    return () => {
      active = false;
    };
  }, [patientId, selectedMonth]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/doctor"
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            &larr; Back to Doctor Portal
          </Link>
          <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {patient ? patient.name : 'Patient Glucose Overview'}
          </h1>
          {patient?.email && (
            <p className="mt-0.5 text-sm text-slate-500">{patient.email}</p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="doctor-report-date" className="text-xs font-semibold text-slate-600">
            Report date:
          </label>
          <input
            id="doctor-report-date"
            type="date"
            max={today}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || today)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />
        </div>
      </div>

      <ErrorMessage message={reportsError} />

      {reportsLoading ? (
        <Loader text="Loading patient reports..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <ReportSummary
              title="Daily Report"
              subtitle={`Selected date: ${selectedDate}`}
              report={dailyReport}
            />
            <ReportSummary
              title="Month-to-Date"
              subtitle={
                mtdReport
                  ? `${mtdReport.startDate} to ${mtdReport.endDate}`
                  : ''
              }
              report={mtdReport}
            />
            <ReportSummary
              title="Previous Month"
              subtitle={
                monthlyReport
                  ? `${monthlyReport.startDate} to ${monthlyReport.endDate}`
                  : ''
              }
              report={monthlyReport}
            />
          </div>

          <DailyReadingList readings={dailyReport?.readings || []} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DailyGlucoseChart
          readings={dailyReport?.readings || []}
          selectedDate={selectedDate}
          loading={reportsLoading}
          error={reportsError}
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

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Patient Reading History
            </h2>
            <p className="text-xs text-slate-500">
              Read-only view of authorized patient glucose logs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Filter patient readings by date"
              max={today}
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/15"
            />
            {filterDate && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilterDate('');
                  setCurrentPage(1);
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        <ErrorMessage message={readingsError} />

        {readingsLoading ? (
          <Loader text="Loading patient reading history..." />
        ) : (
          <ReadingList
            readings={readings}
            pagination={pagination}
            onPageChange={setCurrentPage}
            loading={readingsLoading}
            readOnly
          />
        )}
      </section>
    </div>
  );
}
