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
  RotateCcw,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { ResumeDocument, ResumeVersion, AppRoute } from '../types/resume';
import {
  calculateCompletionScore,
  formatRelativeDate,
  getTemplateMeta,
  sanitizeResumePayload,
  serializeResumeToText,
  stableResumeSignature,
} from '../lib/resumeUtils';
import {
  getResumeById,
  saveResume,
  saveResumeVersion,
  listResumeVersions,
  deleteResumeVersion,
} from '../lib/firestoreService';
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
  const { showToast, confirm } = useToast();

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

  // Version History Drawer
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [savingVersion, setSavingVersion] = useState(false);
  const [busyVersionId, setBusyVersionId] = useState<string | null>(null);

  // Live Page-Break Measurement
  const [sheetHeightPx, setSheetHeightPx] = useState(0);
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef<string>('');
  const latestResumeRef = useRef<ResumeDocument | null>(resume);
  const saveInFlightRef = useRef<Promise<void> | null>(null);
  const saveErrorShownRef = useRef<boolean>(false);

  useEffect(() => {
    latestResumeRef.current = resume;
  }, [resume]);

  useEffect(() => {
    const el = sheetContainerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.scrollHeight > 0) setSheetHeightPx(el.scrollHeight);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (el.scrollHeight > 0) setSheetHeightPx(el.scrollHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [resume, mobileTab]);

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

  const loadVersions = useCallback(async () => {
    if (!resume || !user) return;
    setVersionsLoading(true);
    setVersionsError('');
    try {
      const items = await listResumeVersions(resume.id, user.uid);
      setVersions(items);
    } catch {
      setVersionsError('Could not load version history.');
    } finally {
      setVersionsLoading(false);
    }
  }, [resume, user]);

  const handleOpenHistory = () => {
    setHistoryOpen((prev) => {
      const next = !prev;
      if (next) void loadVersions();
      return next;
    });
  };

  const handleSaveSnapshot = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!resume || !user || savingVersion) return;
    setSavingVersion(true);
    try {
      await flushSave(resume);
      const label =
        snapshotLabel.trim() ||
        `Snapshot · ${new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })}`;
      const created = await saveResumeVersion(resume, user.uid, label);
      setSnapshotLabel('');
      setVersions((prev) => [created, ...prev.filter((v) => v.id !== created.id)]);
      showToast('Version snapshot saved to history.', 'success');
    } catch {
      showToast('Could not save version snapshot.', 'error');
    } finally {
      setSavingVersion(false);
    }
  };

  const handleRestoreVersion = async (v: ResumeVersion) => {
    if (!resume || !user) return;
    const hasFullSnapshot = Boolean(v.snapshotJson && v.snapshotJson.trim().length > 0);
    const ok = await confirm({
      title: 'Restore this version?',
      description: hasFullSnapshot
        ? `This replaces your current draft with "${v.label}". You can still press Undo afterward.`
        : `This older snapshot only stored the template and summary from "${v.label}". Restore those fields?`,
      confirmLabel: 'Restore',
    });
    if (!ok) return;

    setBusyVersionId(v.id);
    try {
      let restoredFull = false;
      if (hasFullSnapshot) {
        try {
          const parsed = JSON.parse(v.snapshotJson || '') as Partial<ResumeDocument>;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const sanitized = sanitizeResumePayload(
              { ...resume, ...parsed, id: resume.id, ownerId: user.uid } as ResumeDocument,
              user.uid
            );
            updateResume(() => ({
              ...sanitized,
              createdAt: resume.createdAt,
            }));
            restoredFull = true;
          }
        } catch {
          restoredFull = false;
        }
      }

      if (!restoredFull) {
        updateResume((prev) => ({
          ...prev,
          templateId: v.templateId,
          summary: v.summary,
        }));
        showToast('Restored template and summary from legacy snapshot.', 'info');
      } else {
        showToast(`Restored "${v.label}".`, 'success');
      }
      setHistoryOpen(false);
    } finally {
      setBusyVersionId(null);
    }
  };

  const handleDeleteVersion = async (v: ResumeVersion) => {
    if (!resume) return;
    const ok = await confirm({
      title: 'Delete snapshot?',
      description: `Remove "${v.label}" from version history? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;

    setBusyVersionId(v.id);
    try {
      await deleteResumeVersion(resume.id, v.id);
      setVersions((prev) => prev.filter((item) => item.id !== v.id));
      showToast('Snapshot deleted.', 'info');
    } catch {
      showToast('Could not delete snapshot.', 'error');
    } finally {
      setBusyVersionId(null);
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

  const singlePageMm = resume.style.pageSize === 'letter' ? 279.4 : 297;
  const singlePagePx = singlePageMm * (96 / 25.4);
  const pageCount =
    sheetHeightPx > 0 ? Math.max(1, Math.ceil((sheetHeightPx - 4) / singlePagePx)) : 1;
  const overflowRatio =
    pageCount > 1 ? (sheetHeightPx - (pageCount - 1) * singlePagePx) / singlePagePx : 0;
  const isSlightOverflow = pageCount > 1 && overflowRatio > 0 && overflowRatio < 0.22;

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
            onClick={handleOpenHistory}
            title="Version history"
            aria-label="Version history"
            aria-expanded={historyOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
              historyOpen
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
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
          <div className="no-print mb-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-1.5">
            <div className="flex items-center gap-2">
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
            </div>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="tabular-nums">Completion: {resume.completionScore}%</span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="tabular-nums">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </span>
            {isSlightOverflow && (
              <span
                className="inline-flex items-center gap-1 text-amber-700 font-medium"
                title="Only a small amount spills onto the last page. Tighten line height, margins, or spacing to fit cleanly."
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Slight overflow</span>
              </span>
            )}
          </div>

          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
            }}
            className="print:transform-none transition-transform duration-150 mb-12"
          >
            <div ref={sheetContainerRef} className="relative">
              <ResumePreview resume={resume} />
              {pageCount > 1 &&
                Array.from({ length: pageCount - 1 }, (_, i) => {
                  const breakIdx = i + 1;
                  const isOverflowBreak = isSlightOverflow && breakIdx === pageCount - 1;
                  return (
                    <div
                      key={breakIdx}
                      aria-hidden="true"
                      style={{ top: `${breakIdx * singlePagePx}px` }}
                      className={`no-print pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed ${
                        isOverflowBreak ? 'border-amber-500/85' : 'border-slate-400/75'
                      }`}
                    >
                      <span
                        className={`absolute right-2 -top-5 text-[10px] font-mono tracking-tight px-1.5 py-0.5 rounded bg-white/95 border shadow-xs ${
                          isOverflowBreak
                            ? 'text-amber-800 border-amber-300'
                            : 'text-slate-500 border-slate-200'
                        }`}
                      >
                        Page {breakIdx} ends · Page {breakIdx + 1}
                      </span>
                    </div>
                  );
                })}
            </div>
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
      {/* Version History Slide-Over Drawer */}
      {historyOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Version history"
        >
          <div
            className="fixed inset-0 bg-slate-900/25"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="relative z-10 w-full max-w-sm bg-white border-l border-slate-200 shadow-xl flex flex-col h-full">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Version history</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Save labeled checkpoints and restore anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                aria-label="Close version history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveSnapshot}
              className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 space-y-2.5 shrink-0"
            >
              <label className="block text-xs font-medium text-slate-700">
                Save current draft as snapshot
                <input
                  type="text"
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Tailored for Stripe, Pre-edit backup"
                  className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
              </label>
              <button
                type="submit"
                disabled={savingVersion}
                className="w-full px-3 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                {savingVersion ? 'Saving snapshot…' : 'Save snapshot'}
              </button>
            </form>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {versionsLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Loading saved versions…
                </div>
              ) : versionsError ? (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md flex items-center justify-between gap-2">
                  <span>{versionsError}</span>
                  <button
                    type="button"
                    onClick={() => void loadVersions()}
                    className="font-medium underline cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              ) : versions.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-xs font-medium text-slate-700">No snapshots yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Save your current draft above before making major edits.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {versions.map((v) => {
                    const tpl = getTemplateMeta(v.templateId);
                    const isFull = Boolean(v.snapshotJson && v.snapshotJson.trim().length > 0);
                    const isBusy = busyVersionId === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`border border-slate-200 rounded-md p-3.5 bg-white transition-opacity ${
                          isBusy ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {v.label}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                              <span>{tpl.name}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{v.completionScore}%</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatRelativeDate(v.createdAt)}
                              </span>
                            </div>
                            <div
                              className={`mt-1 text-[11px] ${
                                isFull ? 'text-slate-600' : 'text-amber-700'
                              }`}
                            >
                              {isFull ? 'Full snapshot' : 'Template & summary only'}
                            </div>
                          </div>
                        </div>

                        {v.summary.trim() && (
                          <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {v.summary.trim()}
                          </p>
                        )}

                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void handleRestoreVersion(v)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteVersion(v)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                            title="Delete snapshot"
                            aria-label={`Delete snapshot ${v.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
