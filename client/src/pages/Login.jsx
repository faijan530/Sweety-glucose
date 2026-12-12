import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Input from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { getHomePathForRole } from '../routes/ProtectedRoute';
import { getApiErrorMessage } from '../services/api';
import { validateLogin } from '../utils/validation';

export default function Login() {
  const { isAuthenticated, login, user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={getHomePathForRole(user?.role)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');

    const validation = validateLogin({ email, password });
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const signedInUser = await login({ email: email.trim(), password });
      navigate(getHomePathForRole(signedInUser?.role));
    } catch (error) {
      setApiError(getApiErrorMessage(error, 'Failed to sign in'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-teal-50 via-slate-50 to-slate-100 px-3 sm:px-4 py-6 sm:py-10">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl sm:rounded-3xl bg-white shadow-xl shadow-slate-900/5 ring-1 ring-slate-900/5 grid grid-cols-1 md:grid-cols-12">
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-950 p-6 sm:p-10 text-white md:col-span-5 flex flex-col justify-between gap-6 md:gap-10">
          <div
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative space-y-3 md:space-y-6">
            <div className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                </svg>
              </span>
              <div>
                <span className="block text-lg font-bold tracking-tight text-white">
                  Sweety
                </span>
                <span className="block text-[11px] font-medium uppercase tracking-widest text-teal-300/80">
                  Glucose Care
                </span>
              </div>
            </div>

            <div className="space-y-2 md:space-y-3">
              <h1 className="text-xl sm:text-2xl font-bold leading-tight tracking-tight text-white">
                Calm, structured daily glucose care.
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                Record fasting and post-meal readings cleanly and monitor daily,
                month-to-date, and monthly patterns at a glance.
              </p>
            </div>
          </div>

          <div className="relative hidden md:block space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                Built for daily clarity
              </p>
              <ul className="space-y-2 text-xs text-slate-200">
                <li className="flex items-center gap-2.5">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-400/20 text-teal-300">
                    ✓
                  </span>
                  4 daily slots (Fasting, Breakfast, Lunch, Dinner)
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-400/20 text-teal-300">
                    ✓
                  </span>
                  High, low &amp; average summaries
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-400/20 text-teal-300">
                    ✓
                  </span>
                  Private, patient-scoped records
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-11 md:col-span-7 flex flex-col justify-center">
          <div className="mb-7">
            <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-600/15">
              Account Login
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Sign in to your account
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Enter your email and password to continue.
            </p>
          </div>

          <div className="space-y-5">
            <ErrorMessage message={apiError} />

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                id="login-email"
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
              />

              <Input
                id="login-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                }
              />

              <Button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 py-3"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-600">
                New to Sweety?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
