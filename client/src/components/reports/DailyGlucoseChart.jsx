import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { transformDailyChartData } from '../../utils/charts';
import ErrorMessage from '../common/ErrorMessage';
import Loader from '../common/Loader';

function DailyTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{item.slotLabel}</p>
      <p className="mt-0.5 text-slate-500">Date: {item.date}</p>
      <p className="mt-1 font-bold tabular-nums text-teal-700">
        {item.value} mg/dL
      </p>
    </div>
  );
}

export default function DailyGlucoseChart({
  readings = [],
  selectedDate,
  loading = false,
  error = '',
}) {
  const chartData = transformDailyChartData(readings);

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-slate-900">
          Daily Glucose Trend
        </h2>
        <p className="mt-0.5 text-xs font-medium text-slate-500">
          Date: {selectedDate} · Available meal slots (mg/dL)
        </p>
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <Loader text="Loading daily chart..." />
      ) : error ? null : chartData.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No readings recorded for {selectedDate}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Recorded readings for this date will appear here by meal slot.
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
                dataKey="slotLabel"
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
              <Tooltip content={<DailyTooltip />} />
              <Line
                type="monotone"
                dataKey="value"
                name="Glucose (mg/dL)"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 5, fill: '#0d9488', strokeWidth: 2, stroke: '#ffffff' }}
                activeDot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
