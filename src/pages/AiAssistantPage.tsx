import { useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import type { ResumeDocument } from '../types/resume';
import { requestAiWriting, type WritingMode } from '../lib/aiClient';
import { serializeResumeToText } from '../lib/resumeUtils';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

const MODES: Array<{ id: WritingMode; label: string; placeholder: string }> = [
  {
    id: 'summary',
    label: 'Professional Summary',
    placeholder: 'Briefly share your real background, years of experience, or coursework and skills…',
  },
  {
    id: 'experience',
    label: 'Work Experience',
    placeholder: 'Paste rough notes or weak bullet points you want turned into sharper wording…',
  },
  {
    id: 'skills',
    label: 'Skills Suggestions',
    placeholder: 'List skills you already know or leave blank to get role-based suggestions…',
  },
  {
    id: 'project',
    label: 'Project Descriptions',
    placeholder: 'Describe your project, tools used, and real outcome…',
  },
  {
    id: 'grammar',
    label: 'Grammar & Clarity',
    placeholder: 'Paste any sentence, summary, or bullet point to tighten grammar and clarity…',
  },
];

export function AiAssistantPage({ resumes }: { resumes: ResumeDocument[] }) {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<WritingMode>('summary');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [contextResumeId, setContextResumeId] = useState('');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [editableDraft, setEditableDraft] = useState('');

  const activeMode = MODES.find((m) => m.id === mode) || MODES[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const ctxResume = resumes.find((r) => r.id === contextResumeId);
      const res = await requestAiWriting({
        mode,
        targetRole,
        experienceLevel: profile?.experienceLevel || '',
        inputText,
        contextSummary: ctxResume ? serializeResumeToText(ctxResume).slice(0, 3000) : '',
      });
      setSuggestions(res.suggestions || []);
      setNotes(res.notes || '');
      if (res.suggestions?.[0]) setEditableDraft(res.suggestions[0]);
      showToast('Suggestions ready to review and edit.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI request failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy text.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Mode Selector */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              setSuggestions([]);
              setNotes('');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
              mode === m.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#1E3A8A]" />
              <span>{activeMode.label}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Never fabricates employment history, certifications, or metrics. Always review and edit before adding to your resume.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Target role
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. UX Researcher"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Ground in saved resume (optional)
              <select
                value={contextResumeId}
                onChange={(e) => setContextResumeId(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A8A]"
              >
                <option value="">None</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Your source notes
            <textarea
              rows={7}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={activeMode.placeholder}
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Generating…' : 'Generate Suggestions'}
          </button>
        </form>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Editable draft workspace</h3>
            {editableDraft && (
              <button
                type="button"
                onClick={() => handleCopy(editableDraft)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:underline cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy text</span>
              </button>
            )}
          </div>

          <textarea
            rows={7}
            value={editableDraft}
            onChange={(e) => setEditableDraft(e.target.value)}
            placeholder="Generated suggestions appear here so you can verify facts and edit wording freely."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-50/40 focus:outline-none focus:bg-white focus:border-[#1E3A8A]"
          />

          {suggestions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-600">Options (click to load above):</div>
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setEditableDraft(s)}
                  className="w-full text-left p-3 text-xs text-slate-700 border border-slate-200 rounded-md hover:border-[#1E3A8A] cursor-pointer whitespace-pre-line"
                >
                  {s}
                </button>
              ))}
              {notes && <p className="text-xs text-slate-500 pt-1">{notes}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
