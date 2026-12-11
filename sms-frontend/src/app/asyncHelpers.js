import { createAsyncThunk } from '@reduxjs/toolkit';
import { normalizeError } from '../shared/utils/errors';

export function apiThunk(type, call, options) {
  return createAsyncThunk(
    type,
    async (arg, { rejectWithValue, signal, dispatch, getState }) => {
      try {
        return await call(arg, { signal, dispatch, getState });
      } catch (error) {
        return rejectWithValue(normalizeError(error));
      }
    },
    options
  );
}

export const idleState = () => ({ status: 'idle', error: null });

/**
 * Wires pending/fulfilled/rejected of `thunk` to `state[key]` ({ status, error, ... }).
 * Aborted requests (superseded or unmounted) are ignored so they never flash an error.
 */
export function addAsyncCases(builder, thunk, key, onSuccess) {
  builder
    .addCase(thunk.pending, (state) => {
      state[key].status = 'loading';
      state[key].error = null;
    })
    .addCase(thunk.fulfilled, (state, action) => {
      state[key].status = 'succeeded';
      if (onSuccess) onSuccess(state, action);
    })
    .addCase(thunk.rejected, (state, action) => {
      if (action.meta.aborted) return;
      state[key].status = 'failed';
      state[key].error = action.payload?.message ?? action.error?.message ?? 'Request failed.';
    });
}

/** Skip dispatching a fetch while the same one is already running. */
export const notWhileLoading = (selector) => (_arg, { getState }) =>
  selector(getState()).status !== 'loading';
