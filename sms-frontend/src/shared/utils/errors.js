import axios from 'axios';
import { API_BASE_URL } from './constants';

const STATUS_MESSAGES = {
  400: 'The request was not accepted. Check the values you entered.',
  401: 'Your session has expired. Sign in again.',
  403: "You don't have permission to do that.",
  404: 'The requested item was not found.',
  409: 'That conflicts with an existing record.',
  413: 'The file is too large.',
  429: 'Too many attempts. Wait a minute and try again.',
  500: 'The server hit an unexpected error. Try again in a moment.',
  502: 'An upstream service failed. Try again later.',
  503: 'The server is unavailable right now.',
  504: 'The payment provider took too long to respond. Try again.',
};

export function normalizeError(error) {
  if (axios.isCancel(error) || error?.name === 'CanceledError') {
    return { message: 'Request cancelled.', status: null, kind: 'canceled', fieldErrors: {} };
  }

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const timedOut = error.code === 'ECONNABORTED';
      return {
        message: timedOut
          ? 'The server took too long to respond. Try again.'
          : `Can't reach the server at ${API_BASE_URL}. Check that the API is running, the URL is right and CORS allows this origin.`,
        status: null,
        kind: 'network',
        fieldErrors: {},
      };
    }

    const { status, data } = error.response;
    const fieldErrors = {};
    let message = null;

    if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) {
      message = data.trim();
    } else if (data && typeof data === 'object') {
      if (data.errors && typeof data.errors === 'object') {
        for (const [field, msgs] of Object.entries(data.errors)) {
          const text = Array.isArray(msgs) ? msgs[0] : String(msgs);
          if (field) fieldErrors[field] = text;
        }
        message = Object.values(fieldErrors)[0] ?? null;
      }
      message = data.message || message || data.detail || data.title || null;
    }

    return {
      message: message || STATUS_MESSAGES[status] || `Request failed (HTTP ${status}).`,
      status,
      kind: 'http',
      fieldErrors,
    };
  }

  return { message: error?.message || 'Something went wrong.', status: null, kind: 'unknown', fieldErrors: {} };
}
 
export function applyFieldErrors(setError, details, fieldMap = {}) {
  let applied = false;
  for (const [serverField, text] of Object.entries(details?.fieldErrors ?? {})) {
    const key = serverField.split('.').pop().toLowerCase();
    const formField = fieldMap[key];
    if (formField) {
      setError(formField, { type: 'server', message: text });
      applied = true;
    }
  }
  return applied;
}
