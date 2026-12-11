import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { logout, selectCurrentUser, selectIsAuthenticated, selectRole, selectToken } from '../../features/auth/authSlice';

export function useAuth() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const token = useSelector(selectToken);
  const role = useSelector(selectRole);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const signOut = useCallback(() => dispatch(logout()), [dispatch]);
  return { user, token, role, isAuthenticated, logout: signOut };
}
