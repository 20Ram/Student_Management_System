import { useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { pushToast } from '../../features/notifications/notificationsSlice';

export function useToast() {
  const dispatch = useDispatch();
  return useMemo(
    () => ({
      success: (message) => dispatch(pushToast('success', message)),
      error: (message) => dispatch(pushToast('error', message)),
      info: (message) => dispatch(pushToast('info', message)),
    }),
    [dispatch]
  );
}
