/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import type { AppRoute, ResumeDocument, TemplateId } from './types/resume';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/ToastProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PublicHeader } from './components/layout/PublicHeader';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { TemplateGalleryPage } from './pages/TemplateGalleryPage';
import { AuthPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { CreateResumePage } from './pages/CreateResumePage';
import { EditorPage } from './pages/EditorPage';
import { PreviewPage } from './pages/PreviewPage';
import { AtsCheckerPage } from './pages/AtsCheckerPage';
import { JobAnalyzerPage } from './pages/JobAnalyzerPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { listUserResumes } from './lib/firestoreService';
import { applyRouteSeo } from './lib/seo';

// Vercel builds this same repository twice with different VITE_APP_MODE values.
// The marketing deployment serves public pages; the app deployment serves the workspace.
const IS_MARKETING_SITE = import.meta.env.VITE_APP_MODE === 'marketing';
const APP_ORIGIN = import.meta.env.VITE_APP_ORIGIN || 'https://app.resumint.cv';
const MARKETING_ORIGIN = import.meta.env.VITE_MARKETING_ORIGIN || 'https://resumint.cv';
const MARKETING_ROUTES = new Set(['landing', 'features', 'templates']);

function parsePathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'landing' };
  if (clean === '/features') return { name: 'features' };
  if (clean === '/templates') return { name: 'templates' };
  if (clean === '/login') return { name: 'login' };
  if (clean === '/register') return { name: 'register' };
  if (clean === '/forgot-password') return { name: 'forgot-password' };
  if (clean === '/dashboard') return { name: 'dashboard' };
  if (clean === '/new') return { name: 'new' };
  if (clean === '/ats') return { name: 'ats' };
  if (clean === '/job-analyzer') return { name: 'job-analyzer' };
  if (clean === '/ai-assistant') return { name: 'ai-assistant' };
  if (clean === '/settings') return { name: 'settings' };
  const editMatch = clean.match(/^\/editor\/([a-zA-Z0-9_-]+)$/);
  if (editMatch) return { name: 'editor', resumeId: editMatch[1] };
  const prevMatch = clean.match(/^\/preview\/([a-zA-Z0-9_-]+)$/);
  if (prevMatch) return { name: 'preview', resumeId: prevMatch[1] };
  return { name: 'not-found', path: pathname || '/' };
}

function routeToPath(route: AppRoute): string {
  switch (route.name) {
    case 'landing':
      return '/';
    case 'editor':
      return `/editor/${route.resumeId}`;
    case 'preview':
      return `/preview/${route.resumeId}`;
    case 'not-found':
      return route.path || '/';
    default:
      return `/${route.name}`;
  }
}

const PROTECTED_ROUTES = new Set([
  'dashboard',
  'new',
  'editor',
  'preview',
  'ats',
  'job-analyzer',
  'ai-assistant',
  'settings',
]);

function ResumintRouter() {
  const { user, authReady } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() =>
    parsePathToRoute(window.location.pathname)
  );
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('modern');
  const [pendingRoute, setPendingRoute] = useState<AppRoute | null>(null);
  const [resumes, setResumes] = useState<ResumeDocument[]>([]);
  const [resumesLoading, setResumesLoading] = useState(false);
  const [resumesError, setResumesError] = useState('');
  const [newlyCreated, setNewlyCreated] = useState<ResumeDocument | null>(null);

  const navigate = useCallback((next: AppRoute) => {
    const targetPath = routeToPath(next);

    // Keep public marketing pages on resumint.cv and move account/workspace
    // actions to app.resumint.cv without relying on cross-project rewrites.
    if (IS_MARKETING_SITE && !MARKETING_ROUTES.has(next.name)) {
      const appUrl = new URL(targetPath, APP_ORIGIN);
      window.location.assign(appUrl.toString());
      return;
    }

    // Public-site navigation from the app (logo, Back to home, Features, sign-out).
    // Keep the workspace's Templates route inside the app.
    if (!IS_MARKETING_SITE && (next.name === 'landing' || next.name === 'features')) {
      const marketingUrl = new URL(next.name === 'landing' ? '/' : targetPath, MARKETING_ORIGIN);
      window.location.assign(marketingUrl.toString());
      return;
    }

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parsePathToRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Keep page <title>, meta description, OpenGraph, Twitter, canonical, and robots synced per route
  useEffect(() => {
    let resumeTitle: string | undefined;
    if (route.name === 'editor' || route.name === 'preview') {
      const matched =
        (newlyCreated && newlyCreated.id === route.resumeId ? newlyCreated : null) ||
        resumes.find((r) => r.id === route.resumeId) ||
        null;
      resumeTitle = matched?.title;
    }
    applyRouteSeo(route, { resumeTitle });
  }, [route, resumes, newlyCreated]);

  const refreshResumes = useCallback(async (silent = false) => {
    if (!user) {
      setResumes([]);
      return;
    }
    if (!silent) {
      setResumesLoading(true);
      setResumesError('');
    }
    try {
      const list = await listUserResumes(user.uid);
      setResumes(list);
    } catch {
      if (!silent) {
        setResumesError('Could not load your resumes right now. Please refresh.');
      }
    } finally {
      if (!silent) {
        setResumesLoading(false);
      }
    }
  }, [user]);

  const handleResumesChanged = useCallback(() => {
    void refreshResumes(true);
  }, [refreshResumes]);

  useEffect(() => {
    if (authReady && user) {
      void refreshResumes();
    } else if (authReady && !user) {
      setResumes([]);
    }
  }, [authReady, user, refreshResumes]);

  // Keep each hostname focused on its own part of the product.
  useEffect(() => {
    if (!authReady) return;

    if (IS_MARKETING_SITE && !MARKETING_ROUTES.has(route.name)) {
      navigate(route);
      return;
    }

    if (!IS_MARKETING_SITE && (route.name === 'landing' || route.name === 'features')) {
      navigate(route);
    }
  }, [authReady, route, user, navigate]);

  // Redirect protected routes to Login when unauthenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user && PROTECTED_ROUTES.has(route.name)) {
      setPendingRoute(route);
      navigate({ name: 'login' });
    }
  }, [authReady, user, route, navigate]);

  const handleUseTemplate = (templateId: TemplateId) => {
    setSelectedTemplate(templateId);
    if (user) {
      navigate({ name: 'new' });
    } else {
      setPendingRoute({ name: 'new' });
      navigate({ name: 'register' });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-slate-500">
        Loading Resumint…
      </div>
    );
  }

  // Full-screen Authenticated Editor & Preview Routes
  if (user && route.name === 'editor') {
    return (
      <EditorPage
        resumeId={route.resumeId}
        initialResume={newlyCreated && newlyCreated.id === route.resumeId ? newlyCreated : null}
        navigate={navigate}
        onResumesChanged={handleResumesChanged}
      />
    );
  }

  if (user && route.name === 'preview') {
    return <PreviewPage resumeId={route.resumeId} navigate={navigate} />;
  }

  // Custom 404 Route
  if (route.name === 'not-found') {
    return (
      <>
        <PublicHeader route={route} navigate={navigate} />
        <NotFoundPage missingPath={route.path} navigate={navigate} />
      </>
    );
  }

  // Public Pages
  if (route.name === 'landing') {
    return (
      <>
        <PublicHeader route={route} navigate={navigate} />
        <LandingPage navigate={navigate} onSelectTemplate={handleUseTemplate} />
      </>
    );
  }

  if (route.name === 'features') {
    return (
      <>
        <PublicHeader route={route} navigate={navigate} />
        <FeaturesPage navigate={navigate} />
      </>
    );
  }

  if (route.name === 'templates') {
    if (user && !IS_MARKETING_SITE) {
      return (
        <AppShell
          route={route}
          navigate={navigate}
          title="Template Gallery"
          subtitle="Six ATS-friendly layouts built with distinct structures"
        >
          <TemplateGalleryPage embedded onUseTemplate={handleUseTemplate} />
        </AppShell>
      );
    }
    return (
      <>
        <PublicHeader route={route} navigate={navigate} />
        <TemplateGalleryPage onUseTemplate={handleUseTemplate} />
      </>
    );
  }

  if (route.name === 'login' || route.name === 'register' || route.name === 'forgot-password') {
    return (
      <>
        <PublicHeader route={route} navigate={navigate} />
        <AuthPage
          mode={route.name}
          navigate={navigate}
          onSuccess={() => {
            const dest = pendingRoute || { name: 'dashboard' as const };
            setPendingRoute(null);
            navigate(dest);
          }}
        />
      </>
    );
  }

  // Authenticated Workspace Pages
  if (!user) return null;

  if (route.name === 'dashboard') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="Dashboard"
        subtitle="Your saved resumes and tailored versions"
      >
        <DashboardPage
          resumes={resumes}
          loading={resumesLoading}
          error={resumesError}
          onRefresh={refreshResumes}
          navigate={navigate}
        />
      </AppShell>
    );
  }

  if (route.name === 'new') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="Create New Resume"
        subtitle="Choose a template, pick how to begin, and open the editor"
      >
        <CreateResumePage
          initialTemplate={selectedTemplate}
          onCancel={() => navigate({ name: 'dashboard' })}
          onCreated={(created) => {
            setNewlyCreated(created);
            setResumes((prev) => [created, ...prev]);
            navigate({ name: 'editor', resumeId: created.id });
          }}
        />
      </AppShell>
    );
  }

  if (route.name === 'ats') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="ATS Resume Checker"
        subtitle="Structural, formatting, and keyword diagnostics"
      >
        <AtsCheckerPage resumes={resumes} />
      </AppShell>
    );
  }

  if (route.name === 'job-analyzer') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="Job Description Analyser"
        subtitle="Compare your resume to a posting and create tailored copies"
      >
        <JobAnalyzerPage
          resumes={resumes}
          navigate={navigate}
          onCreatedTailored={(tailored) => {
            setNewlyCreated(tailored);
            setResumes((prev) => [tailored, ...prev]);
            navigate({ name: 'editor', resumeId: tailored.id });
          }}
        />
      </AppShell>
    );
  }

  if (route.name === 'ai-assistant') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="AI Writing Assistant"
        subtitle="Grounded suggestions for summaries, bullets, skills, projects, and grammar"
      >
        <AiAssistantPage resumes={resumes} />
      </AppShell>
    );
  }

  if (route.name === 'settings') {
    return (
      <AppShell
        route={route}
        navigate={navigate}
        title="Account Settings"
        subtitle="Profile defaults and session management"
      >
        <SettingsPage />
      </AppShell>
    );
  }

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <ResumintRouter />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
