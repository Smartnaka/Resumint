import { ArrowLeft, LayoutTemplate, FilePlus2 } from 'lucide-react';
import type { AppRoute } from '../types/resume';
import { useAuth } from '../context/AuthContext';

interface NotFoundPageProps {
  missingPath: string;
  navigate: (route: AppRoute) => void;
}

export function NotFoundPage({ missingPath, navigate }: NotFoundPageProps) {
  const { user } = useAuth();

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] flex items-center justify-center px-6 py-16">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-8 sm:p-10">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A8A]">
          Error 404
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          We could not find a page at{' '}
          <span className="font-mono text-xs text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded break-all">
            {missingPath || '/'}
          </span>
          . It may have been moved, renamed, or mistyped.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(user ? { name: 'dashboard' } : { name: 'landing' })}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{user ? 'Go to Dashboard' : 'Back to Home'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: 'templates' })}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LayoutTemplate className="w-4 h-4" />
            <span>Browse Templates</span>
          </button>
        </div>

        <div className="mt-7 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
          <button
            type="button"
            onClick={() => navigate({ name: 'features' })}
            className="hover:text-slate-900 underline underline-offset-4 cursor-pointer"
          >
            Explore features
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => navigate({ name: 'new' })}
              className="inline-flex items-center gap-1 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Create new resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ name: 'login' })}
              className="hover:text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
