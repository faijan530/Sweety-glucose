function StatTile({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function ReportSummary({ title, subtitle, report }) {
  const totalReadings = report?.totalReadings ?? 0;
  const isEmpty = totalReadings === 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Total Readings" value={totalReadings} />
        <StatTile
          label="Highest"
          value={report?.highest !== null && report?.highest !== undefined ? `${report.highest} mg/dL` : '—'}
        />
        <StatTile
          label="Lowest"
          value={report?.lowest !== null && report?.lowest !== undefined ? `${report.lowest} mg/dL` : '—'}
        />
        <StatTile
          label="Average"
          value={report?.average !== null && report?.average !== undefined ? `${report.average} mg/dL` : '—'}
        />
      </div>

      {isEmpty && (
        <p className="text-xs text-slate-500">
          No readings recorded for this period.
        </p>
      )}
    </section>
  );
}
