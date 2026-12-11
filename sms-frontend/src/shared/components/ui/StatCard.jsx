import { Card } from './Card';
import { StatCardSkeleton } from './Skeleton';

export default function StatCard({ label, value, hint, icon: Icon, loading }) {
  if (loading) return <StatCardSkeleton />;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className="rounded-md bg-indigo-50 p-2 text-indigo-600">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 font-serif text-3xl font-semibold text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}
