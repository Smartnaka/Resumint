import { useState } from 'react';
import { ArrowRight, ChevronDown, Check } from 'lucide-react';
import type { AppRoute, TemplateId } from '../types/resume';
import { TEMPLATES, getSampleResume } from '../lib/resumeUtils';
import { ResumePreview } from '../components/resume/ResumePreview';
import { useAuth } from '../context/AuthContext';

const HERO_IMG = '/src/assets/images/hero_studio_backdrop_1798446976281.jpg';
const ATS_IMG = '/src/assets/images/feature_ats_editorial_1798398889530.jpg';
const AVATAR_CLAIRE = '/src/assets/images/avatar_claire_1798398890135.jpg';
const AVATAR_MARCUS = '/src/assets/images/avatar_marcus_1798398890263.jpg';

const HERO_TEMPLATES: Array<{ id: TemplateId; label: string }> = [
  { id: 'modern', label: 'Modern' },
  { id: 'executive', label: 'Executive' },
  { id: 'technical', label: 'Technical' },
  { id: 'minimalist', label: 'Minimalist' },
];

const FAQS = [
  {
    q: 'Are the resume templates genuinely ATS-friendly?',
    a: 'Every Resumint template uses standard semantic headings, selectable vector text, clear single-line metadata, and clean reading order so Applicant Tracking Systems can parse your experience accurately.',
  },
  {
    q: 'Will the AI assistant invent experience or metrics?',
    a: 'No. Writing suggestions are strictly grounded in the details you enter. When a number would strengthen a bullet point, Resumint inserts a neutral placeholder such as [X%] for you to replace with your real figure.',
  },
  {
    q: 'Can I switch templates after entering my information?',
    a: 'Yes. Your resume content is stored separately from presentation, so switching among all six layouts updates the structure instantly without losing any sections or bullets.',
  },
  {
    q: 'Can I tailor a resume for a specific job description?',
    a: 'Yes. Paste any job posting into the Job Description Analyser to inspect matching skills, missing keywords, and suggested wording—then create a separate tailored copy without overwriting your master resume.',
  },
  {
    q: 'Which export formats are supported?',
    a: 'You can download selectable-text PDF files directly, print to vector PDF using your browser print dialog, or export an editable Microsoft Word (.docx) document.',
  },
];

interface LandingPageProps {
  navigate: (route: AppRoute) => void;
  onSelectTemplate: (templateId: TemplateId) => void;
}

export function LandingPage({ navigate, onSelectTemplate }: LandingPageProps) {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroTemplate, setHeroTemplate] = useState<TemplateId>('modern');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [atsImgFailed, setAtsImgFailed] = useState(false);

  const heroSample = getSampleResume(heroTemplate);
  const secondaryTemplateId: TemplateId =
    heroTemplate === 'executive' ? 'modern' : 'executive';
  const secondarySample = getSampleResume(secondaryTemplateId);

  const primaryAction = () => navigate(user ? { name: 'new' } : { name: 'register' });

  return (
    <div className="bg-[#F8F9FA]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
            >
              Build a Resume That Gets You Noticed.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Create professional, ATS-friendly resumes that help you stand out and move closer to your next opportunity.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={primaryAction}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Create Your Resume</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'templates' })}
                className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Templates
              </button>
            </div>
            <p className="mt-6 text-xs text-slate-500">
              Six ATS-friendly layouts · Real-time editor · PDF and DOCX export
            </p>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <div className="relative h-[370px] sm:h-[430px] lg:h-[455px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMG}
                  alt="Minimalist architectural studio desk with natural morning light, laptop edge, matte black fountain pen, and navy linen folio"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300"
                />
              )}

              {/* Subtle edge vignette so crisp printed resume sheets stand out naturally */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/20 via-slate-900/5 to-transparent"
              />

              {/* Layered resume sheets anchored on the sunlit desk */}
              <div className="relative h-full w-full flex items-start justify-center pt-6 sm:pt-8 px-4 sm:px-6 overflow-hidden">
                {/* Secondary offset sheet behind for print depth */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none select-none absolute top-11 left-1/2 -translate-x-[68%] -rotate-[5deg] origin-top rounded-[2px] opacity-95 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)]"
                >
                  <ResumePreview resume={secondarySample} scale={0.36} />
                </div>

                {/* Primary interactive resume sheet */}
                <button
                  type="button"
                  onClick={() => onSelectTemplate(heroTemplate)}
                  aria-label={`Open ${heroTemplate} resume template`}
                  className="group relative z-10 text-left rounded-[2px] bg-white shadow-[0_24px_54px_-14px_rgba(15,23,42,0.36),0_6px_16px_-4px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/5 transition-transform duration-200 ease-out hover:-translate-y-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
                >
                  <div className="hidden sm:block pointer-events-none">
                    <ResumePreview resume={heroSample} scale={0.44} />
                  </div>
                  <div className="sm:hidden pointer-events-none">
                    <ResumePreview resume={heroSample} scale={0.36} />
                  </div>
                </button>
              </div>
            </div>

            {/* Clean interactive template switcher bar */}
            <div className="mt-3.5 flex items-end justify-between gap-4 border-b border-slate-200/80">
              <div className="flex items-center gap-4 overflow-x-auto" role="tablist" aria-label="Preview template style">
                {HERO_TEMPLATES.map((tpl) => {
                  const active = heroTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHeroTemplate(tpl.id)}
                      className={`text-xs font-medium pb-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-slate-900 border-[#0F172A]'
                          : 'text-slate-500 border-transparent hover:text-slate-800'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onSelectTemplate(heroTemplate)}
                className="text-xs font-medium pb-2.5 text-[#1E3A8A] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use layout
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              How it works
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Built for university students, recent graduates, engineers, executives, and career switchers.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
            {[
              {
                num: '01. Choose a structure',
                body: 'Pick one of six distinct ATS-friendly templates or start from an imported resume PDF or document.',
              },
              {
                num: '02. Draft and refine',
                body: 'Edit every section side by side with a live preview, custom typography, autosave, and optional grounded AI phrasing.',
              },
              {
                num: '03. Tailor and export',
                body: 'Run an ATS structure check, compare against a job description to create a tailored copy, and export cleanly to PDF or DOCX.',
              },
            ].map((step) => (
              <div key={step.num} className="pt-5 border-t border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">{step.num}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Template Showcase */}
      <section className="border-t border-slate-200/80 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                Six distinct, ATS-friendly layouts
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Each template uses its own structural grid, hierarchy, and typographic rhythm—switch freely without losing content.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ name: 'templates' })}
              className="text-sm font-medium text-[#1E3A8A] hover:underline underline-offset-4 whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              View all templates
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {TEMPLATES.map((tpl) => {
              const sample = getSampleResume(tpl.id);
              return (
                <div key={tpl.id} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-4 flex justify-center hover:border-slate-400 transition-colors cursor-pointer text-left"
                  >
                    <div className="pointer-events-none shadow-sm transition-transform duration-200 group-hover:scale-[1.015]">
                      <ResumePreview resume={sample} scale={0.33} />
                    </div>
                  </button>
                  <div className="mt-3.5 flex items-baseline justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{tpl.category}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(tpl.id)}
                      className="text-xs font-medium text-[#1E3A8A] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                    >
                      Use layout
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Built for real job applications
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Every feature serves clarity, accuracy, and faster iteration without cluttered toolbars.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-7 border border-slate-200 rounded-lg bg-[#F8F9FA]">
              <h3 className="text-lg font-semibold text-slate-900">
                Three-column live resume editor
              </h3>
              <p className="mt-2 text-sm text-slate-600 max-w-xl leading-relaxed">
                Reorder sections, toggle visibility, add custom entries, undo and redo edits, and adjust fonts, spacing, margins, and page dimensions while watching the rendered sheet update instantaneously.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
                {[
                  'Autosaves securely to your account',
                  'Multi-page A4 and US Letter support',
                  'Undo / redo edit history stack',
                  'Instant template switching',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-7 border border-slate-200 rounded-lg bg-white flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Grounded AI writing assistant
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Refine summaries, experience bullets, projects, skill lists, and grammar. Suggestions never fabricate employment history or metrics and stay editable before insertion.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(user ? { name: 'ai-assistant' } : { name: 'register' })}
                className="mt-6 text-sm font-medium text-[#1E3A8A] hover:underline underline-offset-4 self-start cursor-pointer"
              >
                Try writing assistant
              </button>
            </div>
          </div>

          {/* ATS + Job Analyser split */}
          <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px]">
              {!atsImgFailed ? (
                <img
                  src={ATS_IMG}
                  alt="Neatly aligned printed resume layouts beside a brushed aluminum ruler"
                  referrerPolicy="no-referrer"
                  onError={() => setAtsImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-sm text-slate-500">
                  ATS layout inspection preview
                </div>
              )}
            </div>
            <div className="lg:col-span-7 flex flex-col justify-center">
              <h3 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                ATS diagnostics & job description tailoring
              </h3>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Upload an existing PDF or select a saved resume to inspect structural completeness, formatting risks, missing sections, and keyword relevance. Paste any job posting to compare requirements side by side and spin off a separate tailored version—keeping your master resume intact.
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Diagnostic scores highlight areas to clarify and do not guarantee ATS or hiring outcomes.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate(user ? { name: 'ats' } : { name: 'register' })}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Open ATS Checker
                </button>
                <button
                  type="button"
                  onClick={() => navigate(user ? { name: 'job-analyzer' } : { name: 'register' })}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 transition-colors cursor-pointer"
                >
                  Analyse a Job Posting
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clearly labeled demo testimonials */}
      <section className="border-t border-slate-200/80 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              How candidates use Resumint
            </h2>
            <p className="text-xs text-slate-500">Illustrative demo stories</p>
          </div>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <blockquote className="p-7 bg-white border border-slate-200 rounded-lg">
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                “I maintained one master product resume and spun off three tailored versions without breaking margins or losing older bullet points. The two-column Modern layout exported cleanly to PDF on the first try.”
              </p>
              <footer className="mt-5 flex items-center gap-3">
                <img
                  src={AVATAR_CLAIRE}
                  alt="Claire T. demo portrait"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Claire T.</div>
                  <div className="text-xs text-slate-500">Product Manager · Demo Story</div>
                </div>
              </footer>
            </blockquote>

            <blockquote className="p-7 bg-white border border-slate-200 rounded-lg">
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                “Most builders bury engineering skills under giant headers. The Technical template put my stack, GitHub, and distributed systems projects right above the fold with zero layout bloat.”
              </p>
              <footer className="mt-5 flex items-center gap-3">
                <img
                  src={AVATAR_MARCUS}
                  alt="Marcus D. demo portrait"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Marcus D.</div>
                  <div className="text-xs text-slate-500">Senior Software Engineer · Demo Story</div>
                </div>
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Frequently asked questions
          </h2>
          <div className="mt-8 divide-y divide-slate-200 border-t border-b border-slate-200">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-medium text-slate-900">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 leading-relaxed pr-8">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-slate-200/80 py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Ready to write your next chapter?
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            Create an account to save multiple resume versions, switch templates freely, and export clean PDF and DOCX documents.
          </p>
          <div className="mt-7 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={primaryAction}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Create Your Resume
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'features' })}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 transition-colors cursor-pointer"
            >
              Explore Features
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900 text-sm">Resumint</span>
            <span aria-hidden="true">·</span>
            <span>Professional resume workspace</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => navigate({ name: 'features' })} className="hover:text-slate-900 cursor-pointer">
              Features
            </button>
            <button type="button" onClick={() => navigate({ name: 'templates' })} className="hover:text-slate-900 cursor-pointer">
              Templates
            </button>
            <button type="button" onClick={() => navigate({ name: 'login' })} className="hover:text-slate-900 cursor-pointer">
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
