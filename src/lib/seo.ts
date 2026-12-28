import type { AppRoute } from '../types/resume';

export interface RouteSeoMeta {
  title: string;
  description: string;
  noIndex?: boolean;
}

const DEFAULT_DESCRIPTION =
  'Create clean, ATS-friendly resumes with live editing, six templates, AI writing help, and instant PDF or Word (.docx) export on Resumint.';

export function getRouteSeo(
  route: AppRoute,
  options?: { resumeTitle?: string }
): RouteSeoMeta {
  const safeResumeTitle = options?.resumeTitle?.trim();

  switch (route.name) {
    case 'landing':
      return {
        title: 'Resumint — Build ATS-Friendly Resumes Fast',
        description: DEFAULT_DESCRIPTION,
      };
    case 'features':
      return {
        title: 'Features — Resumint Resume Builder',
        description:
          "Explore Resumint's live resume editor, version history snapshots, ATS checker, job description matcher, and PDF or Word (.docx) exports.",
      };
    case 'templates':
      return {
        title: 'Resume Templates — Resumint',
        description:
          'Browse six structured, ATS-friendly resume templates built for corporate, modern, minimalist, executive, technical, and graduate roles.',
      };
    case 'login':
      return {
        title: 'Sign In — Resumint',
        description:
          'Sign in to Resumint to access your saved resumes, tailored applications, version history snapshots, and AI career tools.',
      };
    case 'register':
      return {
        title: 'Create Account — Resumint',
        description:
          'Start your free Resumint account to craft tailored resumes, check ATS readiness, and export polished PDF and Word (.docx) files.',
      };
    case 'forgot-password':
      return {
        title: 'Reset Password — Resumint',
        description:
          'Recover access to your Resumint account and get back to editing, tailoring, and exporting your resumes.',
        noIndex: true,
      };
    case 'dashboard':
      return {
        title: 'Dashboard — Resumint',
        description:
          'Manage your master resumes, tailored applications, completion progress, and template filters from your Resumint workspace.',
        noIndex: true,
      };
    case 'new':
      return {
        title: 'Create New Resume — Resumint',
        description:
          'Start a new resume from scratch, import an existing PDF or Word file, or pick one of six ATS-friendly templates on Resumint.',
        noIndex: true,
      };
    case 'editor':
      return {
        title: safeResumeTitle
          ? `${safeResumeTitle} — Editor — Resumint`
          : 'Resume Editor — Resumint',
        description:
          'Edit resume content, track live page breaks, restore version history snapshots, and customize layout styling in real time.',
        noIndex: true,
      };
    case 'preview':
      return {
        title: safeResumeTitle
          ? `${safeResumeTitle} — Preview — Resumint`
          : 'Resume Preview — Resumint',
        description:
          'Preview your finished resume layout and download it as an ATS-friendly PDF, print-ready vector file, or editable Word (.docx).',
        noIndex: true,
      };
    case 'ats':
      return {
        title: 'ATS Resume Checker — Resumint',
        description:
          'Scan your resume for formatting issues, missing sections, and role keyword gaps with practical ATS diagnostic feedback.',
        noIndex: true,
      };
    case 'job-analyzer':
      return {
        title: 'Job Description Analyser — Resumint',
        description:
          'Compare your resume against any job posting to uncover keyword gaps and create tailored resume versions in seconds.',
        noIndex: true,
      };
    case 'ai-assistant':
      return {
        title: 'AI Writing Assistant — Resumint',
        description:
          'Polish summaries, experience bullets, projects, and skills with grounded AI writing suggestions you control completely.',
        noIndex: true,
      };
    case 'settings':
      return {
        title: 'Account Settings — Resumint',
        description:
          'Update your Resumint profile defaults, target role, experience level, and account sign-in preferences.',
        noIndex: true,
      };
    case 'not-found':
      return {
        title: '404 Page Not Found — Resumint',
        description:
          'The page you requested could not be found on Resumint. Return to the home page, dashboard, or template gallery.',
        noIndex: true,
      };
  }
}

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyRouteSeo(
  route: AppRoute,
  options?: { resumeTitle?: string }
): void {
  const meta = getRouteSeo(route, options);
  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  const ogImageUrl = `${origin}/og-image.jpg`;

  document.title = meta.title;
  upsertMetaTag('meta[name="description"]', 'name', 'description', meta.description);
  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', meta.description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
  upsertMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);
  upsertMetaTag(
    'meta[name="robots"]',
    'name',
    'robots',
    meta.noIndex ? 'noindex, nofollow' : 'index, follow'
  );
  upsertCanonical(canonicalUrl);
}
