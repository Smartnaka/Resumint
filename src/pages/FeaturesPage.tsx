import { ArrowRight } from 'lucide-react';
import type { AppRoute } from '../types/resume';
import { useAuth } from '../context/AuthContext';

export function FeaturesPage({ navigate }: { navigate: (route: AppRoute) => void }) {
  const { user } = useAuth();

  const sections = [
    {
      number: '01',
      title: 'Three-Column Resume Editor',
      description:
        'Work with clear separation between content and design. Edit personal info, summary, work experience, education, skills, projects, certifications, awards, languages, volunteer history, and custom sections while watching your document update immediately.',
      points: [
        'Add, remove, hide, and reorder sections',
        'Undo and redo history during editing sessions',
        'Font family, font size, primary/text colors, line spacing, margins, and section spacing',
        'Switch between A4 and US Letter page dimensions',
      ],
    },
    {
      number: '02',
      title: 'Six Genuinely Distinct Templates',
      description:
        'Switch freely among Modern Professional, Classic Corporate, Minimalist, Executive, Technical / Developer, and Graduate / Entry-Level without retyping or losing any saved fields.',
      points: [
        'Distinct structural grids, not color swaps',
        'Graceful handling of missing optional sections',
        'Built-in support for long descriptions and multiple pages',
        'ATS-readable hierarchy and selectable text',
      ],
    },
    {
      number: '03',
      title: 'Grounded AI Writing Assistant',
      description:
        'Powered by server-side Gemini AI with strict truthfulness rules so suggestions sharpen your wording without fabricating employers, degrees, certifications, or metrics.',
      points: [
        'Generate professional summaries tailored to your career stage',
        'Convert rough job notes into action-verb-led bullet points',
        'Suggest role-relevant skills and strengthen project write-ups',
        'Check grammar and clarity—always editable before insertion',
      ],
    },
    {
      number: '04',
      title: 'ATS Checker & Job Description Analyser',
      description:
        'Inspect structural readiness from either your saved resumes or uploaded PDF/DOCX/TXT files. Paste a job description to see present skills, missing keywords, and create a tailored copy without touching your original.',
      points: [
        'Upload PDF, DOCX, or TXT resumes directly',
        'Actionable formatting and contact completeness diagnostics',
        'One-click creation of a separate tailored resume copy',
        'Saved analysis history linked to your private account',
      ],
    },
    {
      number: '05',
      title: 'Reliable PDF & DOCX Export',
      description:
        'Export selectable-text PDF documents directly with accurate margins and multi-page pagination, print vector PDFs from your browser, or download editable Word (.docx) files.',
      points: [
        'Direct selectable-text PDF generation',
        'Clean browser vector Print-to-PDF stylesheet',
        'Editable Microsoft Word (.docx) export',
        'Zero clipped text or overlapping sections',
      ],
    },
  ];

  return (
    <div className="bg-[#F8F9FA] py-16">
      <div className="max-w-5xl mx-auto px-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Everything required to build a serious resume.
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Designed for clarity and speed—from university students writing their first CV to senior leaders tailoring executive roles.
          </p>
        </div>

        <div className="mt-14 divide-y divide-slate-200 border-t border-b border-slate-200 bg-white rounded-lg border">
          {sections.map((s) => (
            <div key={s.number} className="p-8 grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-4">
                <div className="font-mono text-xs text-slate-400 tabular-nums">{s.number}</div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{s.title}</h2>
              </div>
              <div className="md:col-span-8">
                <p className="text-sm text-slate-600 leading-relaxed">{s.description}</p>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                  {s.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="text-[#1E3A8A] mt-0.5">·</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(user ? { name: 'new' } : { name: 'register' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>Create Your Resume</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: 'templates' })}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 transition-colors cursor-pointer"
          >
            Explore Templates
          </button>
        </div>
      </div>
    </div>
  );
}
