import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  Eye,
  Printer,
  FileText,
  History,
  X,
  Sparkles,
} from 'lucide-react';
import type { ResumeDocument, AppRoute } from '../types/resume';
import {
  calculateCompletionScore,
  serializeResumeToText,
  stableResumeSignature,
} from '../lib/resumeUtils';
import { getResumeById, saveResume, saveResumeVersion } from '../lib/firestoreService';
import { exportResumeToPdf, exportResumeToDocx, triggerPrintPdf } from '../lib/exportResume';
import { requestAiWriting, type WritingMode } from '../lib/aiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';
import { SectionEditorPanel } from '../components/editor/SectionEditorPanel';
import { StyleInspectorPanel } from '../components/editor/StyleInspectorPanel';
import { ResumePreview } from '../components/resume/ResumePreview';

interface EditorPageProps {
  resumeId: string;
  initialResume?: ResumeDocument | null;
  navigate: (route: AppRoute) => void;
  onResumesChanged: () => void;
}

interface AiDrawerState {
  mode: WritingMode;
  label: string;
  inputText: string;
  onApply: (text: string) => void;
}

export function EditorPage({
  resumeId,
  initialResume,
  navigate,
  onResumesChanged,
}: EditorPageProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [resume, setResume] = useState<ResumeDocument | null>(
    initialResume && initialResume.id === resumeId ? initialResume : null
  );
  const [loading, setLoading] = useState(!resume);
  const [activeSection, setActiveSection] = useState('personal');
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview' | 'style'>('edit');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [zoom, setZoom] = useState(0.76);

  // Undo / Redo stacks
  const [past, setPast] = useState<ResumeDocument[]>([]);
  const [future, setFuture] = useState<ResumeDocument[]>([]);

  // Inline AI Modal
  const [aiDrawer, setAiDrawer] = useState<AiDrawerState | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResults, setAiResults] = useState<string[]>([]);
  const [aiNotes, setAiNotes] = useState('');
  const [aiDraftText, setAiDraftText] = useState('');

  const saveTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef<string>('');
  const latestResumeRef = useRef<ResumeDocument | null>(resume);
  const saveInFlightRef = useRef<Promise<void> | null>(null);
  const saveErrorShownRef = useRef<boolean>(false);

  useEffect(() => {
    latestResumeRef.current = resume;
  }, [resume]);

  useEffect(() => {
    if (initialResume && initialResume.id === resumeId) {
      setResume(initialResume);
      latestResumeRef.current = initialResume;
      lastSavedRef.current = stableResumeSignature(initialResume);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    getResumeById(resumeId)
      .then((doc) => {
        if (!mounted) return;
        if (!doc) {
          showToast('Resume not found.', 'error');
          navigate({ name: 'dashboard' });
          return;
        }
        setResume(doc);
        latestResumeRef.current = doc;
        lastSavedRef.current = stableResumeSignature(doc);
      })
      .catch(() => {
        if (mounted) showToast('Could not load resume.', 'error');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [resumeId, initialResume, navigate, showToast]);

  const flushSave = useCallback(
    async (docToSave: ResumeDocument) => {
      if (!user) return;
      if (saveInFlightRef.current) {
        await saveInFlightRef.current;
      }
      const target = latestResumeRef.current || docToSave;
      const serialized = stableResumeSignature(target);
      if (serialized === lastSavedRef.current) {
        setSaveState('saved');
        return;
      }
      setSaveState('saving');
      const task = (async () => {
        try {
          await saveResume(target, user.uid);
          lastSavedRef.current = serialized;
          saveErrorShownRef.current = false;
          setSaveState('saved');
          onResumesChanged();
        } catch (err) {
          setSaveState('error');
          if (!saveErrorShownRef.current) {
            saveErrorShownRef.current = true;
            const raw = err instanceof Error ? err.message : '';
            const msg = raw.includes('Missing or insufficient permissions')
              ? 'Could not save changes due to a permissions error. Please refresh and sign in again.'
              : 'Could not save changes. Please check your connection and try again.';
            showToast(msg, 'error');
          }
        }
      })();
      saveInFlightRef.current = task;
      try {
        await task;
      } finally {
        if (saveInFlightRef.current === task) {
          saveInFlightRef.current = null;
        }
      }
    },
    [user, onResumesChanged, showToast]
  );

  // Debounced autosave (>= 1.5s to stay quota-efficient)
  const scheduleAutosave = useCallback(
    (nextDoc: ResumeDocument) => {
      setSaveState('unsaved');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void flushSave(nextDoc);
      }, 1500);
    },
    [flushSave]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateResume = useCallback(
    (updater: (prev: ResumeDocument) => ResumeDocument) => {
      const prev = latestResumeRef.current;
      if (!prev) return;
      const nextRaw = updater(prev);
      const next: ResumeDocument = {
        ...nextRaw,
        completionScore: calculateCompletionScore(nextRaw),
      };
      latestResumeRef.current = next;
      setResume(next);
      setPast((p) => [...p.slice(-29), prev]);
      setFuture([]);
      scheduleAutosave(next);
    },
    [scheduleAutosave]
  );

  const handleUndo = () => {
    if (past.length === 0 || !resume) return;
    const previous = past[past.length - 1];
    latestResumeRef.current = previous;
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [resume, ...f.slice(0, 29)]);
    setResume(previous);
    scheduleAutosave(previous);
  };

  const handleRedo = () => {
    if (future.length === 0 || !resume) return;
    const next = future[0];
    latestResumeRef.current = next;
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-29), resume]);
    setResume(next);
    scheduleAutosave(next);
  };

  const handleSaveSnapshot = async () => {
    if (!resume || !user) return;
    try {
      await flushSave(resume);
      await saveResumeVersion(resume, user.uid, `Snapshot · ${new Date().toLocaleDateString()}`);
      showToast('Version snapshot saved to history.', 'success');
    } catch {
      showToast('Could not save version snapshot.', 'error');
    }
  };

  const runAiAssist = async () => {
    if (!aiDrawer || !resume) return;
    setAiLoading(true);
    try {
      const res = await requestAiWriting({
        mode: aiDrawer.mode,
        targetRole: resume.targetRole || resume.personal.headline,
        experienceLevel: profile?.experienceLevel || '',
        inputText: aiDraftText,
        contextSummary: serializeResumeToText(resume).slice(0, 2500),
      });
      setAiResults(res.suggestions || []);
      setAiNotes(res.notes || '');
      if (res.suggestions?.[0]) setAiDraftText(res.suggestions[0]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI request failed.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading || !resume) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-slate-500">
        Loading editor…
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#F1F5F9] overflow-hidden">
      {/* Compact Editor Top Bar */}
      <header className="no-print h-14 bg-white border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={async () => {
              if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
              await flushSave(resume);
              navigate({ name: 'dashboard' });
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={resume.title}
            maxLength={120}
            onChange={(e) => updateResume((p) => ({ ...p, title: e.target.value }))}
            aria-label="Resume title"
            className="text-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-[#1E3A8A] focus:bg-white rounded px-2 py-1 min-w-[100px] max-w-[220px] truncate focus:outline-none"
          />
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'unsaved'
              ? 'Unsaved changes'
              : saveState === 'error'
              ? 'Save failed'
              : 'Saved'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={past.length === 0}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="hidden sm:block h-5 w-px bg-slate-200 mx-1" />

          <button
            type="button"
            onClick={handleSaveSnapshot}
            title="Save version snapshot"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span>Snapshot</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
              await flushSave(resume);
              navigate({ name: 'preview', resumeId: resume.id });
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            {exportOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setExportOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-md shadow-lg py-1 z-20 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      exportResumeToPdf(resume);
                      showToast('PDF download started.', 'success');
                    }}
                    className="w-full px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Download PDF (ATS-safe)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      triggerPrintPdf();
                    }}
                    className="w-full px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    <span>Print / Save vector PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingDocx}
                    onClick={async () => {
                      setExportOpen(false);
                      setExportingDocx(true);
                      try {
                        await exportResumeToDocx(resume);
                        showToast('Word (.docx) download started.', 'success');
                      } catch {
                        showToast('Could not generate Word (.docx) file.', 'error');
                      } finally {
                        setExportingDocx(false);
                      }
                    }}
                    className="w-full px-3 py-2 text-left text-slate-800 hover:bg-slate-50 disabled:opacity-60 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>{exportingDocx ? 'Exporting Word…' : 'Download Word (.docx)'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet View Switcher */}
      <div className="no-print lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 flex gap-1">
        {(
          [
            ['edit', 'Edit'],
            ['preview', 'Preview'],
            ['style', 'Style'],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 py-1.5 text-xs font-medium rounded cursor-pointer ${
              mobileTab === tab
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Three-Column Live Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: Sections & Content Forms */}
        <aside
          className={`no-print bg-white border-r border-slate-200 w-full lg:w-[340px] xl:w-[370px] shrink-0 ${
            mobileTab === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          <SectionEditorPanel
            resume={resume}
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            onChange={updateResume}
            onRequestAi={(ctx) => {
              setAiDrawer(ctx);
              setAiDraftText(ctx.inputText);
              setAiResults([]);
              setAiNotes('');
            }}
          />
        </aside>

        {/* CENTER: Real-Time Resume Preview */}
        <main
          className={`print-only-canvas flex-1 overflow-auto editor-scroll bg-[#E2E8F0]/60 flex-col items-center p-4 sm:p-8 ${
            mobileTab === 'preview' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="no-print mb-4 flex items-center gap-3 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-1.5">
            <span>Zoom</span>
            <input
              type="range"
              min={0.45}
              max={1.15}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-24 accent-[#1E3A8A]"
            />
            <span className="font-mono tabular-nums w-9 text-right">
              {Math.round(zoom * 100)}%
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="tabular-nums">Completion: {resume.completionScore}%</span>
          </div>

          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
            }}
            className="print:transform-none transition-transform duration-150 mb-12"
          >
            <ResumePreview resume={resume} />
          </div>
        </main>

        {/* RIGHT SIDEBAR: Style & Customisation Inspector */}
        <aside
          className={`no-print bg-white border-l border-slate-200 w-full lg:w-[270px] xl:w-[290px] shrink-0 ${
            mobileTab === 'style' ? 'block' : 'hidden lg:block'
          }`}
        >
          <StyleInspectorPanel resume={resume} onChange={updateResume} />
        </aside>
      </div>

      {/* Inline AI Writing Assistant Modal */}
      {aiDrawer && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-xl w-full p-6 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#1E3A8A]" />
                  <span>{aiDrawer.label}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Suggestions stay grounded in your input and are always editable before applying.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAiDrawer(null)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
                aria-label="Close AI assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto space-y-4">
              <label className="block text-xs font-medium text-slate-700">
                Draft / source text (edit freely before applying)
                <textarea
                  rows={5}
                  value={aiDraftText}
                  onChange={(e) => setAiDraftText(e.target.value)}
                  placeholder="Enter rough notes or existing text…"
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
              </label>

              <button
                type="button"
                onClick={runAiAssist}
                disabled={aiLoading}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
              >
                {aiLoading ? 'Generating suggestions…' : 'Generate grounded suggestions'}
              </button>

              {aiResults.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-600">
                    Click any option to load it into the editor box above:
                  </div>
                  {aiResults.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAiDraftText(s)}
                      className="w-full text-left p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:border-[#1E3A8A] cursor-pointer whitespace-pre-line"
                    >
                      {s}
                    </button>
                  ))}
                  {aiNotes && (
                    <p className="text-xs text-slate-500 pt-1">{aiNotes}</p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAiDrawer(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  aiDrawer.onApply(aiDraftText);
                  setAiDrawer(null);
                  showToast('Applied to resume.', 'success');
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Apply to resume
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
