import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';

/** Hides routes from the wrong role. The role comes from the login response; the API still re-checks it. */
export default function RoleProtectedRoute({ allowed }) {
  const { role } = useAuth();
  if (!allowed.includes(role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
