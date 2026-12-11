import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../../features/auth/authSlice';
import { pushToast } from '../../features/notifications/notificationsSlice';

const MAX_TIMEOUT = 2 ** 31 - 1;

/** Signs the user out when the JWT's own `exp` passes (the API issues 1-hour tokens, no refresh). */
export function useSessionExpiry() {
  const dispatch = useDispatch();
  const expiresAt = useSelector((s) => s.auth.expiresAt);
  const token = useSelector((s) => s.auth.token);

  useEffect(() => {
    if (!token || !expiresAt) return undefined;
    const run = () => {
      dispatch(logout());
      dispatch(pushToast('error', 'Your session expired. Sign in again.'));
    };
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      run();
      return undefined;
    }
    const id = setTimeout(run, Math.min(remaining, MAX_TIMEOUT));
    return () => clearTimeout(id);
  }, [token, expiresAt, dispatch]);
}
