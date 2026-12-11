export default function Loader({ text = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/70 bg-white/80 py-10 text-sm font-medium text-slate-600 shadow-2xs">
      <span
        className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-teal-600"
        aria-hidden="true"
      />
      <span>{text}</span>
    </div>
  );
}
