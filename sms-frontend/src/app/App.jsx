import { Component } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from './routes/AppRoutes';
import Toaster from '../shared/components/feedback/Toaster';
import { useSessionExpiry } from '../shared/hooks/useSessionExpiry';

class ErrorBoundary extends Component {
  state = { failed: false, error: null };
  static getDerivedStateFromError(error) {
    return { failed: true, error };
  }
  componentDidCatch(error) {
    console.error('Unhandled UI error:', error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-slate-600">The page hit an unexpected error. Reload to continue.</p>
        {import.meta.env.DEV && this.state.error?.message && (
          <pre className="max-w-xl overflow-auto rounded bg-red-50 px-3 py-2 text-left text-xs text-red-800" role="alert">
            {this.state.error.message}
          </pre>
        )}
        <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Reload
        </button>
      </div>
    );
  }
}

function Shell() {
  useSessionExpiry();
  return (
    <>
      <AppRoutes />
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
