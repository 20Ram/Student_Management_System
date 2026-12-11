// Token strategy: the API returns the JWT in JSON and does not set cookies, so the token
// cannot be HttpOnly. We keep it in sessionStorage (cleared when the tab closes, survives a
// refresh) and never in localStorage. Any script running on this origin can read it, so XSS
// protection (no dangerouslySetInnerHTML, a small dependency set) matters. Passwords do not
// exist in this system and OTPs are never stored.
const SESSION_KEY = 'sms.session';
const PENDING_KEY = 'sms.pending';

const read = (key) => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode / quota): the session just won't survive a refresh */
  }
};

export const loadSession = () => read(SESSION_KEY);
export const saveSession = (session) => write(SESSION_KEY, session);
export const getToken = () => read(SESSION_KEY)?.token ?? null;
export const clearSession = () => {
  write(SESSION_KEY, null);
  write(PENDING_KEY, null);
};

// Only the email and which flow is in progress - never the OTP.
export const loadPending = () => read(PENDING_KEY);
export const savePending = (pending) => write(PENDING_KEY, pending);
