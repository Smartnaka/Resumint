import { useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Download, Printer, FileText } from 'lucide-react';
import type { ResumeDocument, AppRoute, TemplateId } from '../types/resume';
import { getResumeById, saveResume } from '../lib/firestoreService';
import { exportResumeToPdf, exportResumeToDocx, triggerPrintPdf } from '../lib/exportResume';
import { TEMPLATES, getDefaultStyleForTemplate } from '../lib/resumeUtils';
import { ResumePreview } from '../components/resume/ResumePreview';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

interface PreviewPageProps {
  resumeId: string;
  navigate: (route: AppRoute) => void;
}

export function PreviewPage({ resumeId, navigate }: PreviewPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [resume, setResume] = useState<ResumeDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(0.9);
  const [exportingDocx, setExportingDocx] = useState(false);

  useEffect(() => {
    let active = true;
    getResumeById(resumeId)
      .then((doc) => {
        if (!active) return;
        if (!doc) {
          showToast('Resume not found.', 'error');
          navigate({ name: 'dashboard' });
          return;
        }
        setResume(doc);
      })
      .catch(() => {
        if (active) showToast('Could not load resume preview.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resumeId, navigate, showToast]);

  const handleQuickTemplate = async (templateId: TemplateId) => {
    if (!resume || !user) return;
    const updated: ResumeDocument = {
      ...resume,
      templateId,
      style: { ...getDefaultStyleForTemplate(templateId), pageSize: resume.style.pageSize },
    };
    setResume(updated);
    try {
      await saveResume(updated, user.uid);
      showToast(`Switched template to ${TEMPLATES.find((t) => t.id === templateId)?.name}.`, 'success');
    } catch {
      showToast('Could not save template change.', 'error');
    }
  };

  const handleExportDocx = async () => {
    if (!resume || exportingDocx) return;
    setExportingDocx(true);
    try {
      await exportResumeToDocx(resume);
      showToast('Word (.docx) download started.', 'success');
    } catch {
      showToast('Could not export Word (.docx) file.', 'error');
    } finally {
      setExportingDocx(false);
    }
  };

  if (loading || !resume) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-slate-500">
        Loading preview…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E2E8F0]/60 flex flex-col">
      <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate({ name: 'dashboard' })}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-900 truncate">{resume.title}</span>
          <select
            value={resume.templateId}
            onChange={(e) => handleQuickTemplate(e.target.value as TemplateId)}
            className="hidden md:block px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
          >
            {TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate({ name: 'editor', resumeId: resume.id })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Edit</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPrintPdf()}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportDocx()}
            disabled={exportingDocx}
            title="Export resume preview to Microsoft Word (.docx)"
            aria-label="Export to Word (.docx)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exportingDocx ? 'Exporting…' : 'Export .docx'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportResumeToPdf(resume);
              showToast('PDF download started.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>
        </div>
      </header>

      <div className="print-only-canvas flex-1 overflow-auto p-6 sm:p-10 flex flex-col items-center">
        <div className="no-print mb-5 flex items-center gap-3 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-1.5">
          <span>Zoom</span>
          <input
            type="range"
            min={0.5}
            max={1.25}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-28 accent-[#1E3A8A]"
          />
          <span className="font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
        </div>
        <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }} className="print:transform-none mb-14">
          <ResumePreview resume={resume} />
        </div>
      </div>
    </div>
  );
}
