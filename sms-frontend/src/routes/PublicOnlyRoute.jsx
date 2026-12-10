import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { roleHome } from '../utils/constants';

export default function PublicOnlyRoute() {
  const { isAuthenticated, role } = useAuth();
  if (isAuthenticated) return <Navigate to={roleHome(role)} replace />;
  return <Outlet />;
}
