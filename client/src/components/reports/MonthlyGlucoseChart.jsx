import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { transformMonthlyChartData } from '../../utils/charts';
import ErrorMessage from '../common/ErrorMessage';
import Loader from '../common/Loader';

function MonthlyTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold tabular-nums text-slate-900">{item.date}</p>
      <p className="mt-1 font-bold tabular-nums text-teal-700">
        Average: {item.average} mg/dL
      </p>
      <p className="mt-0.5 text-slate-500">
        {item.readingCount} {item.readingCount === 1 ? 'reading' : 'readings'}
      </p>
    </div>
  );
}

export default function MonthlyGlucoseChart({
  points = [],
  selectedMonth,
  maxMonth,
  onMonthChange,
  loading = false,
  error = '',
}) {
  const chartData = transformMonthlyChartData(points);

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Monthly Glucose Trend
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Daily average glucose for {selectedMonth} (mg/dL)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="monthly-trend-month"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Month:
          </label>
          <input
            id="monthly-trend-month"
            type="month"
            max={maxMonth}
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value || maxMonth)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />
        </div>
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <Loader text="Loading monthly chart..." />
      ) : error ? null : chartData.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No readings recorded for {selectedMonth}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Daily averages will appear here for dates that have readings.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="shortDate"
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
              />
              <YAxis
                unit=" mg/dL"
                width={76}
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                domain={['auto', 'auto']}
              />
              <Tooltip content={<MonthlyTooltip />} />
              <Line
                type="monotone"
                dataKey="average"
                name="Daily Average (mg/dL)"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#0f766e', strokeWidth: 2, stroke: '#ffffff' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
