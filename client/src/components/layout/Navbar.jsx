import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../common/Button';

const PATIENT_NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/readings', label: 'Readings' },
  { to: '/reports', label: 'Reports' },
];

const DOCTOR_NAV_LINKS = [{ to: '/doctor', label: 'Doctor Portal' }];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const isDoctor = user?.role === 'DOCTOR';
  const navLinks = isDoctor ? DOCTOR_NAV_LINKS : PATIENT_NAV_LINKS;
  const homePath = isDoctor ? '/doctor' : '/dashboard';
  const initial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto max-w-5xl px-3 sm:px-4 py-3 space-y-3 md:space-y-0 md:flex md:items-center md:justify-between md:gap-4">
        <div className="flex items-center justify-between gap-4">
          <NavLink
            to={homePath}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm shadow-teal-900/15">
              <svg
                className="h-4.5 w-4.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
              </svg>
            </span>
            <span>Sweety</span>
          </NavLink>

          <div className="flex items-center gap-2.5 md:hidden">
            {user && (
              <span
                title={`${user.name} (${user.role || 'PATIENT'})`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white"
              >
                {initial}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>

        <nav
          className={`grid gap-1 rounded-xl bg-slate-100/90 p-1 ring-1 ring-slate-900/5 md:flex md:items-center ${
            navLinks.length === 1 ? 'grid-cols-1' : 'grid-cols-3'
          }`}
        >
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 md:py-1.5 text-center text-xs sm:text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-white text-teal-700 shadow-xs ring-1 ring-slate-900/5'
                    : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user && (
            <div className="flex items-center gap-2.5 rounded-full bg-slate-100/80 py-1 pl-1.5 pr-3 ring-1 ring-slate-900/5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                {initial}
              </span>
              <span className="text-xs font-semibold text-slate-700">
                {user.name}
              </span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                {isDoctor ? 'Doctor' : 'Patient'}
              </span>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </div>
    </header>
  );
}
