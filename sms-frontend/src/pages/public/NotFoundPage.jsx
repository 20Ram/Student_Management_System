import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../../shared/hooks/useAuth';
import { roleHome } from '../../shared/utils/constants';

export default function NotFoundPage() {
  const { isAuthenticated, role } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <span className="rounded-full bg-slate-200 p-3 text-slate-600"><Compass className="h-7 w-7" aria-hidden="true" /></span>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="max-w-md text-sm text-slate-600">The address doesn't match any page in this app.</p>
      <Link to={isAuthenticated ? roleHome(role) : '/login'} className="mt-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        {isAuthenticated ? 'Back to my dashboard' : 'Go to sign in'}
      </Link>
    </div>
  );
}
