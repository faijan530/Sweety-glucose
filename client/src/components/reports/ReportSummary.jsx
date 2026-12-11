function StatTile({ label, value, accent = 'slate' }) {
  const accentStyles = {
    slate: {
      card: 'border-slate-200/80 bg-slate-50/70',
      dot: 'bg-slate-400',
      text: 'text-slate-900',
    },
    amber: {
      card: 'border-amber-200/70 bg-gradient-to-br from-amber-50/80 to-white',
      dot: 'bg-amber-500',
      text: 'text-amber-950',
    },
    sky: {
      card: 'border-sky-200/70 bg-gradient-to-br from-sky-50/80 to-white',
      dot: 'bg-sky-500',
      text: 'text-sky-950',
    },
    teal: {
      card: 'border-teal-200/70 bg-gradient-to-br from-teal-50/80 to-white',
      dot: 'bg-teal-600',
      text: 'text-teal-950',
    },
  };

  const style = accentStyles[accent] || accentStyles.slate;

  return (
    <div
      className={`rounded-xl border p-3.5 sm:p-4 transition-all hover:shadow-xs ${style.card}`}
    >
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${style.dot}`} />
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
      </div>
      <p className={`mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums ${style.text}`}>
        {value}
      </p>
    </div>
  );
}

export default function ReportSummary({ title, subtitle, report }) {
  const totalReadings = report?.totalReadings ?? 0;
  const isEmpty = totalReadings === 0;

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {subtitle}
            </p>
          )}
        </div>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-900/5">
          {totalReadings} {totalReadings === 1 ? 'reading' : 'readings'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatTile label="Total Readings" value={totalReadings} accent="slate" />
        <StatTile
          label="Highest"
          accent="amber"
          value={
            report?.highest !== null && report?.highest !== undefined
              ? `${report.highest} mg/dL`
              : '—'
          }
        />
        <StatTile
          label="Lowest"
          accent="sky"
          value={
            report?.lowest !== null && report?.lowest !== undefined
              ? `${report.lowest} mg/dL`
              : '—'
          }
        />
        <StatTile
          label="Average"
          accent="teal"
          value={
            report?.average !== null && report?.average !== undefined
              ? `${report.average} mg/dL`
              : '—'
          }
        />
      </div>

      {isEmpty && (
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-500">
          No readings recorded for this period.
        </p>
      )}
    </section>
  );
}
