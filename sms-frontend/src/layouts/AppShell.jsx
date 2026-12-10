import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { GraduationCap, Menu } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { NAV_BY_ROLE, segmentTitle } from "../utils/navigation";
import Sidebar from "../components/layout/Sidebar";
import Breadcrumbs from "../components/layout/Breadcrumbs";
import UserMenu from "../components/layout/UserMenu";
import ChatLauncher from "../components/chat/ChatLauncher";

export default function AppShell() {
  const { user, role, logout } = useAuth();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);

  useEffect(() => setDrawer(false), [pathname]);

  // Scroll back to the top of the content area on every page change.
  useEffect(() => {
    document.getElementById("main")?.scrollTo({ top: 0 });
  }, [pathname]);

  const segments = pathname.split("/").filter(Boolean);
  const title = segmentTitle(segments[segments.length - 1] ?? "", role);

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <Sidebar
        items={NAV_BY_ROLE[role] ?? []}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={drawer}
        onCloseMobile={closeDrawer}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
              aria-expanded={drawer}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            {/* Phones: brand. sm and up: breadcrumbs. */}
            <span className="flex items-center gap-2 font-serif text-base font-semibold text-navy-900 sm:hidden">
              <GraduationCap className="h-5 w-5 text-indigo-600" aria-hidden="true" /> SMS
            </span>
            <div className="hidden min-w-0 sm:block">
              <Breadcrumbs role={role} />
            </div>
          </div>
          <UserMenu user={user} onLogout={logout} />
        </header>

        <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden focus:outline-none">
          <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:px-8">
            <h1 className="mb-5 text-2xl font-semibold sm:mb-6 sm:text-3xl">{title}</h1>
            <Outlet />
          </div>
        </main>
      </div>
      <ChatLauncher />
    </div>
  );
}
