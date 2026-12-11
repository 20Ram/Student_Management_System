import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { GraduationCap, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';

export default function Sidebar({ items, collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  // Escape closes the phone drawer.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onCloseMobile();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const nav = (isCollapsed, onNavigate) => (
    <nav aria-label="Main" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {items.map((item, i) => {
        if (item.heading) {
          return isCollapsed ? (
            <div key={`h-${i}`} className="mx-2 my-3 border-t border-white/10" aria-hidden="true" />
          ) : (
            <p key={`h-${i}`} className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-navy-300">{item.heading}</p>
          );
        }
        const { to, label, icon: Icon } = item;
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            title={isCollapsed ? label : undefined}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? 'bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/40' : 'text-navy-200 hover:bg-white/5 hover:text-white'
              } ${isCollapsed ? 'justify-center' : ''}`
            }
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className={isCollapsed ? 'sr-only' : ''}>{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  const brand = (isCollapsed) => (
    <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4 ${isCollapsed ? 'justify-center' : ''}`}>
      <span className="rounded-md bg-indigo-500 p-1.5 text-white"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
      {!isCollapsed && <span className="font-serif text-base font-semibold text-white">Student Management</span>}
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className={`hidden shrink-0 flex-col bg-navy-900 transition-[width] duration-200 lg:flex ${collapsed ? 'w-[4.5rem]' : 'w-64'}`}>
        {brand(collapsed)}
        {nav(collapsed)}
        <button type="button" onClick={onToggleCollapse} className="m-3 flex shrink-0 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm text-navy-200 hover:bg-white/5 hover:text-white" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden="true" /> : <><PanelLeftClose className="h-5 w-5" aria-hidden="true" /><span>Collapse</span></>}
        </button>
      </aside>

      {/* Mobile / tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-navy-950/60" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col bg-navy-900">
            <button type="button" onClick={onCloseMobile} className="absolute right-3 top-4 rounded p-1 text-navy-200 hover:text-white" aria-label="Close navigation">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {brand(false)}
            {nav(false, onCloseMobile)}
          </aside>
        </div>
      )}
    </>
  );
}
