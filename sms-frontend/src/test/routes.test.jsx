import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../app/routes/ProtectedRoute';
import RoleProtectedRoute from '../app/routes/RoleProtectedRoute';
import authReducer from '../features/auth/authSlice';
import { saveSession } from '../shared/utils/session';

function renderRoute(auth) {
  const store = configureStore({ reducer: { auth: () => auth } });
  render(<Provider store={store}><MemoryRouter initialEntries={['/private']}><Routes>
    <Route path="/login" element={<p>Sign in</p>} />
    <Route path="/unauthorized" element={<p>Access denied</p>} />
    <Route element={<ProtectedRoute />}><Route element={<RoleProtectedRoute allowed={['Admin']} />}>
      <Route path="/private" element={<p>Admin content</p>} />
    </Route></Route>
  </Routes></MemoryRouter></Provider>);
}

describe('route access', () => {
  it('redirects guests to login', () => { renderRoute({ token: null, user: null }); expect(screen.getByText('Sign in')).toBeInTheDocument(); });
  it('blocks another role', () => { renderRoute({ token: 'token', user: { role: 'Student' } }); expect(screen.getByText('Access denied')).toBeInTheDocument(); });
  it('renders an authorized role', () => { renderRoute({ token: 'token', user: { role: 'Admin' } }); expect(screen.getByText('Admin content')).toBeInTheDocument(); });
  it.each(['invalid', `a.${btoa(JSON.stringify({ exp: 1 }))}.b`, `a.${btoa('{}')}.b`])('discards an invalid or expired stored session', token => {
    saveSession({ token, user: { id: 1, role: 'Admin' } });
    expect(authReducer(undefined, { type: 'init' }).token).toBeNull();
  });
});
