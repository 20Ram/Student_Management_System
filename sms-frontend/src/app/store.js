import { combineReducers, configureStore } from '@reduxjs/toolkit';
import authReducer, { logout } from '../features/auth/authSlice';
import adminReducer from '../features/admin/adminSlice';
import studentReducer from '../features/students/studentSlice';
import teacherReducer from '../features/teachers/teacherSlice';
import documentReducer from '../features/documents/documentSlice';
import chatReducer from '../features/chatbot/chatSlice';
import feeReducer from '../features/fees/feeSlice';
import paymentReducer from '../features/payments/paymentSlice';
import academicReducer from '../features/academics/academicSlice';
import notificationsReducer from '../features/notifications/notificationsSlice';
import { setUnauthorizedHandler } from '../services/httpClient';
import { saveSession, savePending } from '../shared/utils/session';
import { pushToast } from '../features/notifications/notificationsSlice';

const appReducer = combineReducers({
  auth: authReducer,
  admin: adminReducer,
  students: studentReducer,
  teachers: teacherReducer,
  documents: documentReducer,
  chat: chatReducer,
  notifications: notificationsReducer,
  fees: feeReducer,
  payments: paymentReducer,
  academic: academicReducer,
});

const rootReducer = (state, action) =>
  action.type === 'auth/loggedOut' ? appReducer(undefined, action) : appReducer(state, action);

export const store = configureStore({ reducer: rootReducer });

let lastSession = null;
let lastPending = null;
store.subscribe(() => {
  const { token, user, pending } = store.getState().auth;
  if (token && user && (token !== lastSession?.token || user !== lastSession?.user)) {
    lastSession = { token, user };
    saveSession(lastSession);
  }
  if (!token) lastSession = null;
  if (pending !== lastPending) {
    lastPending = pending;
    savePending(pending);
  }
});


setUnauthorizedHandler(() => {
  if (!store.getState().auth.token) return;
  store.dispatch(logout());
  store.dispatch(pushToast('error', 'Your session has expired. Sign in again.'));
});
