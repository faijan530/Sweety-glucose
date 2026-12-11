export default function ErrorMessage({ message, variant = 'error' }) {
  if (!message) return null;

  const isSuccess = variant === 'success';
  const styles = isSuccess
    ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-900'
    : 'border-rose-200/80 bg-rose-50/80 text-rose-900';

  return (
    <div
      role="alert"
      className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xs ${styles}`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          isSuccess
            ? 'bg-emerald-600 text-white'
            : 'bg-rose-600 text-white'
        }`}
        aria-hidden="true"
      >
        {isSuccess ? '✓' : '!'}
      </span>
      <span>{message}</span>
    </div>
  );
}
