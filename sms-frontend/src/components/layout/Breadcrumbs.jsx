import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { segmentTitle } from '../../utils/navigation';
import { roleHome } from '../../utils/constants';

export default function Breadcrumbs({ role }) {
  const { pathname } = useLocation();
  const segments = pathname.split('/').filter(Boolean);
  const isRoleSection = ['admin', 'teacher', 'student'].includes(segments[0]);

  // /admin/classes/5 -> Admin > Classes > Details   (every crumb but the last is a link)
  const crumbs = [{ label: isRoleSection ? segments[0][0].toUpperCase() + segments[0].slice(1) : 'Home', to: roleHome(role) }];
  const rest = isRoleSection ? segments.slice(1) : segments;
  rest.forEach((seg, i) => {
    const upto = (isRoleSection ? segments.slice(0, i + 2) : segments.slice(0, i + 1)).join('/');
    crumbs.push({ label: segmentTitle(seg, role), to: `/${upto}` });
  });
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />}
              {!last ? (
                <Link to={c.to} className="truncate rounded hover:text-indigo-700">{c.label}</Link>
              ) : (
                <span aria-current="page" className="truncate font-medium text-slate-700">{c.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
