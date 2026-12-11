import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

export default function DashboardLayout() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-50/40 via-slate-50 to-slate-100/70">
      <Navbar />
      <main className="mx-auto max-w-5xl px-3 sm:px-4 py-5 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
