import { useEffect, useState } from 'react';
import { Briefcase, CopyPlus, Check } from 'lucide-react';
import type { ResumeDocument, JobAnalysis, AppRoute } from '../types/resume';
import { serializeResumeToText, createId, formatRelativeDate } from '../lib/resumeUtils';
import { requestJobAnalysis, type JobAnalyzeResponse } from '../lib/aiClient';
import { saveJobAnalysis, listJobAnalyses, createResume } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

interface JobAnalyzerPageProps {
  resumes: ResumeDocument[];
  navigate: (route: AppRoute) => void;
  onCreatedTailored: (resume: ResumeDocument) => void;
}

export function JobAnalyzerPage({
  resumes,
  navigate,
  onCreatedTailored,
}: JobAnalyzerPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id || '');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [creatingTailored, setCreatingTailored] = useState(false);
  const [result, setResult] = useState<JobAnalyzeResponse | null>(null);
  const [editedSummary, setEditedSummary] = useState('');
  const [history, setHistory] = useState<JobAnalysis[]>([]);

  useEffect(() => {
    if (!selectedResumeId && resumes[0]?.id) {
      setSelectedResumeId(resumes[0].id);
    }
  }, [resumes, selectedResumeId]);

  useEffect(() => {
    if (!user) return;
    listJobAnalyses(user.uid)
      .then(setHistory)
      .catch(() => {});
  }, [user]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const base = resumes.find((r) => r.id === selectedResumeId);
    if (!base) {
      showToast('Create or select a resume first.', 'info');
      return;
    }
    if (jobDescription.trim().length < 20) {
      showToast('Paste a complete job description (at least 20 characters).', 'info');
      return;
    }
    setAnalyzing(true);
    setResult(null);
    try {
      const response = await requestJobAnalysis({
        resumeText: serializeResumeToText(base),
        jobDescription,
        targetRole: targetRole || base.targetRole,
      });
      setResult(response);
      setEditedSummary(response.recommendedSummary || base.summary);
      const saved = await saveJobAnalysis({ ...response, resumeId: base.id }, user.uid);
      setHistory((prev) => [saved, ...prev.slice(0, 14)]);
      showToast('Job description analysis ready.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCreateTailored = async () => {
    if (!user || !result) return;
    const base = resumes.find((r) => r.id === selectedResumeId);
    if (!base) return;
    setCreatingTailored(true);
    try {
      const suffix = result.company
        ? `${result.jobTitle || 'Tailored'} — ${result.company}`
        : result.jobTitle || 'Tailored Version';
      const copy: ResumeDocument = {
        ...base,
        id: createId('res'),
        title: `${base.title.slice(0, 60)} (${suffix})`.slice(0, 120),
        targetRole: (result.jobTitle || base.targetRole).slice(0, 120),
        isTailored: true,
        parentResumeId: base.id,
        tailoredForCompany: (result.company || '').slice(0, 120),
        summary: editedSummary.slice(0, 4000),
      };
      const created = await createResume(copy, user.uid);
      showToast('Created a separate tailored copy. Your original resume is unchanged.', 'success');
      onCreatedTailored(created);
    } catch {
      showToast('Could not create tailored resume copy.', 'error');
    } finally {
      setCreatingTailored(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Compare against a job posting</h2>
            <p className="text-xs text-slate-500 mt-1">
              Paste the role description to spot overlaps, gaps, and create a separate tailored version.
            </p>
          </div>

          {resumes.length === 0 ? (
            <div className="p-4 border border-dashed border-slate-300 rounded text-center space-y-2">
              <p className="text-xs text-slate-600">You need at least one saved resume first.</p>
              <button
                type="button"
                onClick={() => navigate({ name: 'new' })}
                className="text-xs font-medium text-[#1E3A8A] hover:underline cursor-pointer"
              >
                Create a resume
              </button>
            </div>
          ) : (
            <label className="block text-xs font-medium text-slate-700">
              Base resume
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A8A]"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-medium text-slate-700">
            Target role hint (optional)
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Frontend Engineer"
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Job description
            <textarea
              rows={9}
              required
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste responsibilities, requirements, and preferred qualifications…"
              className="mt-1.5 w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>

          <button
            type="submit"
            disabled={analyzing || resumes.length === 0}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {analyzing ? 'Comparing requirements…' : 'Analyse Job Description'}
          </button>
        </form>

        {/* Results */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          {!result ? (
            <div className="py-14 text-center">
              <Briefcase className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">No analysis run yet</h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Results will display matching skills already on your resume, missing keywords to consider, and an editable summary draft.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {result.jobTitle}
                    {result.company && (
                      <span className="font-normal text-slate-500"> · {result.company}</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Estimated keyword & experience alignment (not a hiring guarantee)
                  </p>
                </div>
                <div className="font-display text-3xl font-bold text-[#1E3A8A] tabular-nums">
                  {Math.round(result.matchScore)}%
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Relevant skills already present</span>
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {result.presentSkills.length > 0
                      ? result.presentSkills.join(' · ')
                      : 'None specifically matched yet.'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">
                    Missing keywords (add only if genuinely true)
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {result.missingKeywords.length > 0
                      ? result.missingKeywords.join(' · ')
                      : 'Strong keyword coverage.'}
                  </p>
                </div>
              </div>

              {result.relevantExperience.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">
                    Relevant experience to emphasize
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {result.relevantExperience.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.suggestedImprovements.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">
                    Suggested improvements
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {result.suggestedImprovements.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <label className="block text-xs font-semibold text-slate-900">
                  Recommended summary adjustment (editable before creating copy)
                  <textarea
                    rows={4}
                    value={editedSummary}
                    onChange={(e) => setEditedSummary(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-xs font-normal text-slate-800 border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleCreateTailored}
                  disabled={creatingTailored}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  <span>
                    {creatingTailored
                      ? 'Creating tailored copy…'
                      : 'Create separate tailored resume'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">Saved job comparisons</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 text-left">
                <tr>
                  <th className="px-6 py-2.5 font-medium">Role</th>
                  <th className="px-6 py-2.5 font-medium">Company</th>
                  <th className="px-6 py-2.5 font-medium text-right">Match</th>
                  <th className="px-6 py-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr
                    key={h.id}
                    onClick={() => {
                      setResult(h);
                      setEditedSummary(h.recommendedSummary);
                    }}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-6 py-3 font-medium text-slate-900">{h.jobTitle}</td>
                    <td className="px-6 py-3 text-slate-600">{h.company || '—'}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700">
                      {h.matchScore}%
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 tabular-nums">
                      {formatRelativeDate(h.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
