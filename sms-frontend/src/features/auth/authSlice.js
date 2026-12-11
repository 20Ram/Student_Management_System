import { createSlice } from '@reduxjs/toolkit';
import { addAsyncCases, idleState } from '../../app/asyncHelpers';
import { loadSession, loadPending, clearSession } from '../../shared/utils/session';
import { getTokenExpiry } from '../../shared/utils/jwt';
import {
  registerUser,
  verifyRegistrationOtp,
  requestLoginOtp,
  verifyLoginOtp,
  resendOtp,
} from './authThunks';

function hydrate() {
  const stored = loadSession();
  if (stored?.token && stored?.user) {
    const expiresAt = getTokenExpiry(stored.token);
    if (expiresAt && expiresAt > Date.now()) {
      return { token: stored.token, user: stored.user, expiresAt };
    }
    clearSession();
  }
  return { token: null, user: null, expiresAt: null };
}

const initialState = () => ({
  ...hydrate(),
  pending: loadPending(), // { flow: 'login' | 'register', email } - survives a refresh on /verify-otp
  registerDraft: null, // kept in memory only, used for "resend" during registration
  register: idleState(),
  login: idleState(),
  verify: idleState(),
  resend: idleState(),
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loggedOut: () => ({
      token: null,
      user: null,
      expiresAt: null,
      pending: null,
      registerDraft: null,
      register: idleState(),
      login: idleState(),
      verify: idleState(),
      resend: idleState(),
    }),
    clearPending(state) {
      state.pending = null;
      state.registerDraft = null;
    },
    /** After a profile edit, keep the header in sync (display only). */
    userUpdated(state, action) {
      if (state.user) state.user = { ...state.user, ...action.payload };
    },
    resetAuthStatus(state) {
      state.register = idleState();
      state.login = idleState();
      state.verify = idleState();
      state.resend = idleState();
    },
  },
  extraReducers: (builder) => {
    addAsyncCases(builder, registerUser, 'register', (s, a) => {
      s.pending = { flow: 'register', email: a.meta.arg.Email.trim().toLowerCase() };
      s.registerDraft = a.meta.arg;
    });
    addAsyncCases(builder, requestLoginOtp, 'login', (s, a) => {
      s.pending = { flow: 'login', email: a.meta.arg.trim().toLowerCase() };
      s.registerDraft = null;
    });
    addAsyncCases(builder, verifyRegistrationOtp, 'verify', (s) => {
      s.pending = null;
      s.registerDraft = null;
    });
    addAsyncCases(builder, verifyLoginOtp, 'verify', (s, a) => {
      // LoginResponseDto { token, name, userId, email, roll } - `roll` is the role.
      const { token, name, userId, email, roll } = a.payload;
      s.token = token;
      s.user = { id: userId, name, email, role: roll };
      s.expiresAt = getTokenExpiry(token);
      s.pending = null;
      s.registerDraft = null;
    });
    addAsyncCases(builder, resendOtp, 'resend');
  },
});

export const { loggedOut, clearPending, userUpdated, resetAuthStatus } = authSlice.actions;

/** Clears browser storage first, then resets every slice (see rootReducer in store.js). */
export const logout = () => (dispatch) => {
  clearSession();
  dispatch(loggedOut());
};

export const selectAuth = (state) => state.auth;
export const selectToken = (state) => state.auth.token;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => Boolean(state.auth.token && state.auth.user);
export const selectRole = (state) => state.auth.user?.role ?? null;
export const selectPending = (state) => state.auth.pending;

export default authSlice.reducer;
