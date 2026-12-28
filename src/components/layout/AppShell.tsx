import { useState, type ReactNode } from 'react';
import {
  LayoutGrid,
  FilePlus2,
  FileCheck2,
  Briefcase,
  Sparkles,
  LayoutTemplate,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import type { AppRoute } from '../../types/resume';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../ui/ToastProvider';

interface AppShellProps {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  route,
  navigate,
  title,
  subtitle,
  headerAction,
  children,
}: AppShellProps) {
  const { user, profile, signOut } = useAuth();
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: Array<{ label: string; icon: typeof LayoutGrid; target: AppRoute; activeNames: string[] }> = [
    { label: 'Dashboard', icon: LayoutGrid, target: { name: 'dashboard' }, activeNames: ['dashboard'] },
    { label: 'Create Resume', icon: FilePlus2, target: { name: 'new' }, activeNames: ['new'] },
    { label: 'Templates', icon: LayoutTemplate, target: { name: 'templates' }, activeNames: ['templates'] },
    { label: 'ATS Checker', icon: FileCheck2, target: { name: 'ats' }, activeNames: ['ats'] },
    { label: 'Job Analyser', icon: Briefcase, target: { name: 'job-analyzer' }, activeNames: ['job-analyzer'] },
    { label: 'AI Assistant', icon: Sparkles, target: { name: 'ai-assistant' }, activeNames: ['ai-assistant'] },
    { label: 'Account Settings', icon: Settings, target: { name: 'settings' }, activeNames: ['settings'] },
  ];

  const handleSignOut = async () => {
    await signOut();
    showToast('Signed out of Resumint.', 'info');
    navigate({ name: 'landing' });
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            window.location.assign('https://resumint.cv');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 cursor-pointer"
        >
          Resumint
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.activeNames.includes(route.name);
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                navigate(item.target);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-slate-900/[0.06] text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.03]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1E3A8A]' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80">
        <div className="flex items-center gap-2.5 px-2 py-2">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={profile?.displayName || 'User profile'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center text-xs font-semibold shrink-0">
              {(profile?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-900 truncate">
              {profile?.displayName || user?.displayName || 'Account'}
            </div>
            <div className="text-xs text-slate-500 truncate">{user?.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-1 w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FA]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 shadow-lg z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          {headerAction && <div className="flex items-center gap-2 shrink-0">{headerAction}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
