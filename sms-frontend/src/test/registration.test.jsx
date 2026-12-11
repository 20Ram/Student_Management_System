import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import RegisterPage from '../pages/public/RegisterPage';

const catalog = {
  departments: ['Physics', 'Mathematics'],
  courses: [{ id: 7, code: 'PHY', name: 'Physics', classes: [
    { id: 70, semester: 1, section: 'A', academicYear: '2026', remainingSeats: 3, subjects: [{ code: 'PHY101', name: 'Mechanics' }] },
    { id: 71, semester: 1, section: 'B', academicYear: '2026', remainingSeats: null, subjects: [] },
  ] }],
};

vi.mock('../services/api/registrationApi', () => ({ registrationApi: { catalog: vi.fn(() => Promise.resolve(catalog)) } }));
vi.mock('../features/auth/authThunks', () => ({ registerUser: vi.fn((dto) => ({ type: 'registration/submit', payload: dto })) }));

function renderPage() {
  const store = configureStore({
    reducer: { auth: () => ({ token: null, user: null, pending: null }) },
    middleware: (getDefault) => getDefault().concat(() => (next) => (action) => {
      if (action.type === 'registration/submit') return { unwrap: () => Promise.resolve(action.payload) };
      return next(action);
    }),
  });
  render(<Provider store={store}><MemoryRouter><RegisterPage /></MemoryRouter></Provider>);
}

describe('registration form', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); });

  it('shows server catalog, requires an explicit class, and displays subjects', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'PHY - Physics' });
    fireEvent.change(screen.getByRole('combobox', { name: /Academic program/ }), { target: { value: '7' } });
    expect(screen.getByRole('combobox', { name: /Class/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: /Class/ }), { target: { value: '70' } });
    expect(screen.getByText(/PHY101/)).toBeInTheDocument();
    expect(screen.getByText(/not separate programs/i)).toBeInTheDocument();
  });

  it('shows teacher departments from the catalog', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'PHY - Physics' });
    fireEvent.change(screen.getByRole('combobox', { name: /I am a/ }), { target: { value: 'Teacher' } });
    expect(screen.getByRole('combobox', { name: /Department/ })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Physics' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Mathematics' })).toBeInTheDocument();
  });
});
