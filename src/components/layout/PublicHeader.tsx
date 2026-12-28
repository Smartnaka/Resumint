import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute } from '../../types/resume';
import { useAuth } from '../../context/AuthContext';

interface PublicHeaderProps {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
}

export function PublicHeader({ route, navigate }: PublicHeaderProps) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: Array<{ label: string; target: AppRoute }> = [
    { label: 'Features', target: { name: 'features' } },
    { label: 'Templates', target: { name: 'templates' } },
    { label: 'ATS Check', target: user ? { name: 'ats' } : { name: 'login' } },
    { label: 'Sign In', target: user ? { name: 'dashboard' } : { name: 'login' } },
  ];

  const handleNav = (target: AppRoute) => {
    setMenuOpen(false);
    navigate(target);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#F8F9FA]/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element brand wordmark */}
        <button
          type="button"
          onClick={() => window.location.assign('https://resumint.cv')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Resumint
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const isActive =
              (item.label === 'Features' && route.name === 'features') ||
              (item.label === 'Templates' && route.name === 'templates') ||
              (item.label === 'Sign In' && route.name === 'login');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.target)}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 ${
                  isActive ? 'text-slate-900 underline underline-offset-4' : ''
                }`}
              >
                {item.label === 'Sign In' && user ? 'Dashboard' : item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          <button
            type="button"
            onClick={() => handleNav(user ? { name: 'new' } : { name: 'register' })}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Create Resume' : 'Create Your Resume'}
          </button>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="md:hidden p-2 -mr-2 text-slate-700 hover:text-slate-900 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 flex flex-col gap-3">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className="text-left py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              {item.label === 'Sign In' && user ? 'Dashboard' : item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav(user ? { name: 'new' } : { name: 'register' })}
            className="mt-1 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md text-center cursor-pointer"
          >
            {user ? 'Create Resume' : 'Create Your Resume'}
          </button>
        </div>
      )}
    </header>
  );
}
