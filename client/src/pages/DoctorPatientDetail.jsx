import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import ReadingList from '../components/readings/ReadingList';
import DailyGlucoseChart from '../components/reports/DailyGlucoseChart';
import DailyReadingList from '../components/reports/DailyReadingList';
import MonthlyGlucoseChart from '../components/reports/MonthlyGlucoseChart';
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

const TILE_ACCENTS = {
  slate: {
    card: 'border-slate-200/80 bg-slate-50/70',
    dot: 'bg-slate-400',
    value: 'text-slate-900',
  },
  amber: {
    card: 'border-amber-200/70 bg-gradient-to-br from-amber-50/70 to-white',
    dot: 'bg-amber-500',
    value: 'text-amber-950',
  },
  sky: {
    card: 'border-sky-200/70 bg-gradient-to-br from-sky-50/70 to-white',
    dot: 'bg-sky-500',
    value: 'text-sky-950',
  },
  teal: {
    card: 'border-teal-200/70 bg-gradient-to-br from-teal-50/70 to-white',
    dot: 'bg-teal-600',
    value: 'text-teal-950',
  },
};

function getInitials(name) {
  if (!name) return 'P';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SummaryMetricTile({ label, value, accent = 'slate', muted = false }) {
  const style = TILE_ACCENTS[accent] || TILE_ACCENTS.slate;

  return (
    <div
      className={`min-w-0 rounded-xl border p-3 transition-colors ${style.card}`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
        <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
      </div>
      <p
        className={`mt-1.5 text-base sm:text-[17px] font-bold tracking-tight tabular-nums leading-snug ${
          muted ? 'text-slate-400' : style.value
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function DoctorPeriodSummaryCard({ title, subtitle, badgeLabel, report }) {
  const totalReadings = report?.totalReadings ?? 0;
  const isEmpty = totalReadings === 0;
  const hasHighest = report?.highest !== null && report?.highest !== undefined;
  const hasLowest = report?.lowest !== null && report?.lowest !== undefined;
  const hasAverage = report?.average !== null && report?.average !== undefined;

  return (
    <section className="flex h-full flex-col justify-between rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/15">
                {badgeLabel}
              </span>
            </div>
            <h2 className="mt-2 text-base sm:text-lg font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500 tabular-nums">
                {subtitle}
              </p>
            )}
          </div>

          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
              isEmpty
                ? 'bg-slate-100 text-slate-600 ring-slate-900/5'
                : 'bg-teal-50 text-teal-700 ring-teal-600/15'
            }`}
          >
            {totalReadings} {totalReadings === 1 ? 'reading' : 'readings'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <SummaryMetricTile
            label="Total Readings"
            value={totalReadings}
            accent="slate"
          />
          <SummaryMetricTile
            label="Average"
            accent="teal"
            muted={!hasAverage}
            value={hasAverage ? `${report.average} mg/dL` : '—'}
          />
          <SummaryMetricTile
            label="Highest"
            accent="amber"
            muted={!hasHighest}
            value={hasHighest ? `${report.highest} mg/dL` : '—'}
          />
          <SummaryMetricTile
            label="Lowest"
            accent="sky"
            muted={!hasLowest}
            value={hasLowest ? `${report.lowest} mg/dL` : '—'}
          />
        </div>
      </div>

      {isEmpty ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs font-medium text-slate-500">
          <svg
            className="h-4 w-4 shrink-0 text-slate-400"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7.5" />
            <path d="M10 6.5v4l2.5 1.5" strokeLinecap="round" />
          </svg>
          <span>No readings recorded for this period.</span>
        </div>
      ) : (
        <div className="mt-4 flex items-center justify-between rounded-xl bg-teal-50/60 px-3 py-2 text-xs font-medium text-teal-800">
          <span>Observed spread</span>
          <span className="font-semibold tabular-nums">
            {hasLowest && hasHighest
              ? `${report.lowest} – ${report.highest} mg/dL`
              : 'Active'}
          </span>
        </div>
      )}
    </section>
  );
}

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
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/doctor"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50/80 px-2.5 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-600/15 transition-colors hover:bg-teal-100/80"
            >
              <span aria-hidden="true">&larr;</span>
              <span>Back to Doctor Portal</span>
            </Link>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-900/5">
              Read-Only Clinical View
            </span>
          </div>

          <div className="flex items-center gap-3.5 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-700 text-sm font-bold text-white shadow-xs"
            >
              {getInitials(patient?.name)}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {patient ? patient.name : 'Patient Glucose Overview'}
              </h1>
              {patient?.email && (
                <p className="mt-0.5 truncate text-sm text-slate-500">
                  {patient.email}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 sm:shrink-0">
          <label
            htmlFor="doctor-report-date"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Report date:
          </label>
          <input
            id="doctor-report-date"
            type="date"
            max={today}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || today)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />
          {selectedDate !== today && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedDate(today)}
            >
              Today
            </Button>
          )}
        </div>
      </div>

      <ErrorMessage message={reportsError} />

      {reportsLoading ? (
        <Loader text="Loading patient reports..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <DoctorPeriodSummaryCard
              badgeLabel="Daily"
              title="Daily Report"
              subtitle={`Selected date: ${selectedDate}`}
              report={dailyReport}
            />
            <DoctorPeriodSummaryCard
              badgeLabel="MTD"
              title="Month-to-Date"
              subtitle={
                mtdReport
                  ? `${mtdReport.startDate} to ${mtdReport.endDate}`
                  : ''
              }
              report={mtdReport}
            />
            <div className="md:col-span-2 lg:col-span-1">
              <DoctorPeriodSummaryCard
                badgeLabel="Prev Month"
                title="Previous Month"
                subtitle={
                  monthlyReport
                    ? `${monthlyReport.startDate} to ${monthlyReport.endDate}`
                    : ''
                }
                report={monthlyReport}
              />
            </div>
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
        <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:p-5 shadow-sm ring-1 ring-slate-900/5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Patient Reading History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only view of authorized patient glucose logs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="doctor-history-filter-date"
              className="text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Filter by date:
            </label>
            <input
              id="doctor-history-filter-date"
              type="date"
              aria-label="Filter patient readings by date"
              max={today}
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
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
