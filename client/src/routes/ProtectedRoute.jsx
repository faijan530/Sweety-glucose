import { Navigate, Outlet } from 'react-router-dom';
import Loader from '../components/common/Loader';
import { useAuth } from '../hooks/useAuth';

export function getHomePathForRole(role) {
  return role === 'DOCTOR' ? '/doctor' : '/dashboard';
}

export default function ProtectedRoute({ allowedRoles = null }) {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader text="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const userRole = user?.role || 'PATIENT';
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    return <Navigate to={getHomePathForRole(userRole)} replace />;
  }

  return <Outlet />;
}
