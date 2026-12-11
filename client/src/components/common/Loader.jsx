export default function Loader({ text = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-600">
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600"
        aria-hidden="true"
      />
      <span>{text}</span>
    </div>
  );
}
