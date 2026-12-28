import { useMemo, useState } from 'react';
import {
  FilePlus2,
  Pencil,
  Copy,
  Trash2,
  Eye,
  Type,
  LayoutTemplate,
  Search,
  X,
} from 'lucide-react';
import type { AppRoute, ResumeDocument, TemplateId } from '../types/resume';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate, getTemplateMeta, TEMPLATES } from '../lib/resumeUtils';
import { ResumePreview } from '../components/resume/ResumePreview';
import { useToast } from '../components/ui/ToastProvider';
import {
  duplicateResume,
  deleteResume,
  saveResume,
} from '../lib/firestoreService';

interface DashboardPageProps {
  resumes: ResumeDocument[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
  navigate: (route: AppRoute) => void;
}

export function DashboardPage({
  resumes,
  loading,
  error,
  onRefresh,
  navigate,
}: DashboardPageProps) {
  const { user, profile } = useAuth();
  const { showToast, confirm } = useToast();
  const [renaming, setRenaming] = useState<{ resume: ResumeDocument; title: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'master' | 'tailored'>('all');
  const [templateFilter, setTemplateFilter] = useState<'all' | TemplateId>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'completion' | 'name'>('updated');

  const avgCompletion =
    resumes.length > 0
      ? Math.round(
          resumes.reduce((sum, r) => sum + (r.completionScore || 0), 0) / resumes.length
        )
      : 0;
  const tailoredCount = resumes.filter((r) => r.isTailored).length;
  const firstName = (profile?.displayName || user?.displayName || 'there').split(' ')[0];

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'all' ||
    templateFilter !== 'all' ||
    sortBy !== 'updated';

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setTemplateFilter('all');
    setSortBy('updated');
  };

  const filteredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const toMs = (v: unknown) => {
      if (
        v &&
        typeof v === 'object' &&
        'toMillis' in v &&
        typeof (v as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (v as { toMillis: () => number }).toMillis();
      }
      if (v instanceof Date) return v.getTime();
      if (typeof v === 'string' || typeof v === 'number') {
        const parsed = new Date(v).getTime();
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      return 0;
    };

    const list = resumes.filter((r) => {
      if (typeFilter === 'master' && r.isTailored) return false;
      if (typeFilter === 'tailored' && !r.isTailored) return false;
      if (templateFilter !== 'all' && r.templateId !== templateFilter) return false;
      if (q) {
        const tplName = getTemplateMeta(r.templateId).name.toLowerCase();
        const haystack = [
          r.title,
          r.targetRole,
          r.tailoredForCompany,
          tplName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'completion') {
        return (b.completionScore || 0) - (a.completionScore || 0);
      }
      if (sortBy === 'name') {
        return (a.title || '').localeCompare(b.title || '', undefined, {
          sensitivity: 'base',
        });
      }
      return toMs(b.updatedAt) - toMs(a.updatedAt);
    });
    return sorted;
  }, [resumes, searchQuery, typeFilter, templateFilter, sortBy]);

  const handleDuplicate = async (r: ResumeDocument) => {
    if (!user) return;
    setBusyId(r.id);
    try {
      const copy = await duplicateResume(r, user.uid);
      showToast(`Created copy "${copy.title}".`, 'success');
      await onRefresh();
    } catch {
      showToast('Could not duplicate resume. Please try again.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (r: ResumeDocument) => {
    const ok = await confirm({
      title: 'Delete resume?',
      description: `This permanently deletes "${r.title}". This action cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setBusyId(r.id);
    try {
      await deleteResume(r.id);
      showToast('Resume deleted.', 'info');
      await onRefresh();
    } catch {
      showToast('Could not delete resume.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renaming || !user) return;
    const nextTitle = renaming.title.trim();
    if (!nextTitle) return;
    setBusyId(renaming.resume.id);
    try {
      await saveResume({ ...renaming.resume, title: nextTitle }, user.uid);
      showToast('Resume renamed.', 'success');
      setRenaming(null);
      await onRefresh();
    } catch {
      showToast('Could not rename resume.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome & Quiet KPI Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200/80">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage your master resumes, tailored applications, and saved templates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ name: 'new' })}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Create New Resume</span>
        </button>
      </div>

      {/* Metrics Row (single-elevation, hairline dividers, tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-white border border-slate-200 rounded-lg p-6">
        <div className="sm:border-r sm:border-slate-100 sm:pr-6">
          <div className="text-xs font-medium text-slate-500">Total resumes created</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums font-display">
            {resumes.length}
          </div>
        </div>
        <div className="sm:border-r sm:border-slate-100 sm:pr-6">
          <div className="text-xs font-medium text-slate-500">Average completion</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums font-display">
            {avgCompletion}%
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500">Tailored job versions</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums font-display">
            {tailoredCount}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      {/* Resumes Grid */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-900">Your resumes</h3>
          <button
            type="button"
            onClick={() => navigate({ name: 'templates' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:underline underline-offset-4 cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Browse templates</span>
          </button>
        </div>

        {!loading && resumes.length > 0 && (
          <div className="mb-5 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, role, company, or template…"
                aria-label="Search resumes"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                className="inline-flex bg-white border border-slate-200 rounded-md p-0.5"
                role="group"
                aria-label="Filter by resume type"
              >
                {(
                  [
                    ['all', 'All'],
                    ['master', 'Master'],
                    ['tailored', 'Tailored'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTypeFilter(val)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      typeFilter === val
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <select
                value={templateFilter}
                onChange={(e) => setTemplateFilter(e.target.value as 'all' | TemplateId)}
                aria-label="Filter by template"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-[#1E3A8A] cursor-pointer"
              >
                <option value="all">All templates</option>
                {TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'updated' | 'completion' | 'name')}
                aria-label="Sort resumes"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-[#1E3A8A] cursor-pointer"
              >
                <option value="updated">Recently updated</option>
                <option value="completion">Highest completion</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>
        )}

        {!loading && resumes.length > 0 && hasActiveFilters && (
          <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {filteredResumes.length} of {resumes.length}{' '}
              {resumes.length === 1 ? 'resume' : 'resumes'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-[#1E3A8A] hover:underline underline-offset-4 cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
              >
                <div className="h-56 bg-slate-100" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 w-2/3 bg-slate-200 rounded" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : resumes.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-lg py-16 px-6 text-center">
            <h4 className="text-base font-semibold text-slate-900">No resumes yet</h4>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              Start from scratch, import an existing PDF or DOCX resume, or pick one of six ATS-friendly templates to begin.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => navigate({ name: 'new' })}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Create your first resume</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'templates' })}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 cursor-pointer"
              >
                Explore templates
              </button>
            </div>
          </div>
        ) : filteredResumes.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-lg py-14 px-6 text-center">
            <h4 className="text-base font-semibold text-slate-900">No matching resumes</h4>
            <p className="mt-1.5 text-sm text-slate-600 max-w-sm mx-auto">
              No resumes match your current search or filter settings.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResumes.map((r) => {
              const tpl = getTemplateMeta(r.templateId);
              const isBusy = busyId === r.id;
              return (
                <article
                  key={r.id}
                  className={`bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-opacity ${
                    isBusy ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'editor', resumeId: r.id })}
                    className="bg-slate-100 border-b border-slate-200 p-4 flex justify-center overflow-hidden h-60 cursor-pointer group"
                    aria-label={`Edit ${r.title}`}
                  >
                    <div className="pointer-events-none shadow-sm transition-transform duration-150 group-hover:scale-[1.02]">
                      <ResumePreview resume={r} scale={0.27} />
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-slate-900 truncate">
                          {r.title}
                        </h4>
                        <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5">
                          <span>{tpl.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeDate(r.updatedAt)}</span>
                          {r.isTailored && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#1E3A8A] font-medium">
                                Tailored{r.tailoredForCompany ? ` (${r.tailoredForCompany})` : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Completion Progress */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                        <span>Completion</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {r.completionScore}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1E3A8A] rounded-full transition-all"
                          style={{ width: `${r.completionScore}%` }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => navigate({ name: 'editor', resumeId: r.id })}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => navigate({ name: 'preview', resumeId: r.id })}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="Preview & Export"
                          aria-label={`Preview ${r.title}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenaming({ resume: r, title: r.title })}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="Rename"
                          aria-label={`Rename ${r.title}`}
                        >
                          <Type className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(r)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="Duplicate"
                          aria-label={`Duplicate ${r.title}`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          title="Delete"
                          aria-label={`Delete ${r.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Rename Modal */}
      {renaming && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRenameSubmit}
            className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 shadow-lg"
          >
            <h3 className="text-base font-semibold text-slate-900">Rename resume</h3>
            <label className="block mt-4 text-xs font-medium text-slate-700">
              Resume title
              <input
                type="text"
                value={renaming.title}
                onChange={(e) => setRenaming({ ...renaming, title: e.target.value })}
                maxLength={120}
                required
                autoFocus
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenaming(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Save title
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
