import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../../features/auth/authSlice';

/** { id, name, email, role } from the login response. Display data only, not authorization proof. */
export function useCurrentUser() {
  return useSelector(selectCurrentUser);
}
