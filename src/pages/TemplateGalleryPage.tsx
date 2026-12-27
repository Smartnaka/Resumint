import { useState } from 'react';
import { Eye, X } from 'lucide-react';
import type { TemplateId, TemplateMeta } from '../types/resume';
import { TEMPLATES, getSampleResume } from '../lib/resumeUtils';
import { ResumePreview } from '../components/resume/ResumePreview';

interface TemplateGalleryPageProps {
  embedded?: boolean;
  onUseTemplate: (templateId: TemplateId) => void;
}

const FILTERS = [
  { id: 'all', label: 'All templates' },
  { id: 'professional', label: 'Business & Leadership' },
  { id: 'technical', label: 'Technical' },
  { id: 'early', label: 'Graduate & Minimal' },
];

function matchesFilter(tpl: TemplateMeta, filter: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'professional') {
    return tpl.id === 'modern' || tpl.id === 'corporate' || tpl.id === 'executive';
  }
  if (filter === 'technical') return tpl.id === 'technical';
  if (filter === 'early') return tpl.id === 'graduate' || tpl.id === 'minimalist';
  return true;
}

export function TemplateGalleryPage({ embedded = false, onUseTemplate }: TemplateGalleryPageProps) {
  const [filter, setFilter] = useState('all');
  const [previewId, setPreviewId] = useState<TemplateId | null>(null);

  const visible = TEMPLATES.filter((t) => matchesFilter(t, filter));
  const activePreviewMeta = previewId ? TEMPLATES.find((t) => t.id === previewId) : null;

  return (
    <div className={embedded ? '' : 'bg-[#F8F9FA] py-14'}>
      <div className={embedded ? '' : 'max-w-7xl mx-auto px-6'}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className={`font-display font-bold tracking-tight text-slate-900 ${embedded ? 'text-2xl' : 'text-3xl'}`}>
              Resume templates
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Six ATS-friendly layouts built with distinct grids. All previews show clearly marked sample data so you can judge spacing before starting.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start overflow-x-auto max-w-full">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors cursor-pointer ${
                  filter === f.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {visible.map((tpl) => {
            const sample = getSampleResume(tpl.id);
            return (
              <div
                key={tpl.id}
                className="flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="relative bg-slate-100 p-5 flex justify-center border-b border-slate-200 overflow-hidden">
                  <div className="pointer-events-none shadow-sm">
                    <ResumePreview resume={sample} scale={0.33} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewId(tpl.id)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white/95 border border-slate-200 rounded-md hover:bg-white cursor-pointer shadow-sm"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500">
                    {tpl.category} · {tpl.layoutHint}
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">{tpl.name}</h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed flex-1">
                    {tpl.description}
                  </p>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 truncate">{tpl.defaultFont}</span>
                    <button
                      type="button"
                      onClick={() => onUseTemplate(tpl.id)}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Use template
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Preview Modal */}
      {previewId && activePreviewMeta && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{activePreviewMeta.name}</h3>
                <p className="text-xs text-slate-500">
                  Sample data preview · {activePreviewMeta.audience}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const chosen = previewId;
                    setPreviewId(null);
                    onUseTemplate(chosen);
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  Use this template
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewId(null)}
                  className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-6 flex justify-center">
              <div className="scale-[0.72] sm:scale-[0.85] origin-top">
                <ResumePreview resume={getSampleResume(previewId)} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
