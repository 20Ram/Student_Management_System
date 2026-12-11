import { GraduationCap } from "lucide-react";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-navy-900 p-10 text-navy-100 lg:flex">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-indigo-500 p-2 text-white">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="font-serif text-xl font-semibold text-white">
            Student Management
          </span>
        </div>
        <div>
          <p className="font-serif text-3xl font-semibold leading-snug text-white">
            Records, documents and answers for every student, teacher and
            administrator.
          </p>
          <p className="mt-4 max-w-md text-sm text-navy-200">
            Sign in with a one-time code sent to your email. No password to
            remember.
          </p>
        </div>
        <p className="text-xs text-navy-300">
          Access depends on your role. The server checks every request.
        </p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="rounded-md bg-navy-900 p-1.5 text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-serif text-lg font-semibold text-navy-900">
              Student Management
            </span>
          </div>
          <h1 className="text-3xl font-semibold">{title}</h1>
          {subtitle && (
            <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
          {footer && (
            <div className="mt-6 text-sm text-slate-600">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
