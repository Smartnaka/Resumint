import { useState } from 'react';
import { ArrowLeft, ArrowRight, FileText, Sparkles, Upload, Check } from 'lucide-react';
import mammoth from 'mammoth';
import type { TemplateId, ResumeDocument } from '../types/resume';
import {
  TEMPLATES,
  createBlankResume,
  createId,
  getSampleResume,
} from '../lib/resumeUtils';
import { ResumePreview } from '../components/resume/ResumePreview';
import { useAuth } from '../context/AuthContext';
import { createResume } from '../lib/firestoreService';
import {
  requestParseResume,
  requestAiWriting,
  fileToBase64,
} from '../lib/aiClient';
import { useToast } from '../components/ui/ToastProvider';

type CreationMethod = 'scratch' | 'import' | 'ai';

interface CreateResumePageProps {
  initialTemplate?: TemplateId;
  onCreated: (resume: ResumeDocument) => void;
  onCancel: () => void;
}

export function CreateResumePage({
  initialTemplate = 'modern',
  onCreated,
  onCancel,
}: CreateResumePageProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [templateId, setTemplateId] = useState<TemplateId>(initialTemplate);
  const [method, setMethod] = useState<CreationMethod>('scratch');

  // Step 3 form state
  const [title, setTitle] = useState('');
  const [fullName, setFullName] = useState(profile?.displayName || user?.displayName || '');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [summary, setSummary] = useState('');

  // Import state
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [parsedDraft, setParsedDraft] = useState<Partial<ResumeDocument> | null>(null);

  // AI assisted state
  const [aiBackground, setAiBackground] = useState('');
  const [aiLevel, setAiLevel] = useState('entry');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);

  const handleFileUpload = async (file: File) => {
    setImporting(true);
    try {
      let parsed;
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const base64Pdf = await fileToBase64(file);
        parsed = await requestParseResume({ base64Pdf, mimeType: 'application/pdf' });
      } else if (file.name.toLowerCase().endsWith('.docx')) {
        const buffer = await file.arrayBuffer();
        const extracted = await mammoth.extractRawText({ arrayBuffer: buffer });
        parsed = await requestParseResume({ resumeText: extracted.value });
      } else {
        const text = await file.text();
        parsed = await requestParseResume({ resumeText: text });
      }
      applyParsedData(parsed);
      showToast('Resume parsed. Review your details below before opening the editor.', 'success');
      setStep(3);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not import resume file.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleTextImport = async () => {
    if (!importText.trim()) {
      showToast('Paste your existing resume text first.', 'info');
      return;
    }
    setImporting(true);
    try {
      const parsed = await requestParseResume({ resumeText: importText });
      applyParsedData(parsed);
      showToast('Resume text imported. Please review extracted fields.', 'success');
      setStep(3);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not parse resume text.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const applyParsedData = (parsed: Awaited<ReturnType<typeof requestParseResume>>) => {
    if (parsed.title) setTitle(parsed.title);
    if (parsed.targetRole) setTargetRole(parsed.targetRole);
    if (parsed.personal?.fullName) setFullName(parsed.personal.fullName);
    if (parsed.personal?.email) setEmail(parsed.personal.email);
    if (parsed.personal?.phone) setPhone(parsed.personal.phone);
    if (parsed.personal?.location) setLocation(parsed.personal.location);
    if (parsed.summary) setSummary(parsed.summary);

    setParsedDraft({
      personal: parsed.personal,
      experiences: (parsed.experiences || []).map((e) => ({ ...e, id: createId('exp') })),
      education: (parsed.education || []).map((ed) => ({ ...ed, id: createId('edu') })),
      skills: (parsed.skills || []).map((s) => ({
        id: createId('sk'),
        name: s.name,
        category: s.category || 'Core',
        level: '',
      })),
      projects: (parsed.projects || []).map((p) => ({
        ...p,
        id: createId('pr'),
        startDate: '',
        endDate: '',
      })),
      certifications: (parsed.certifications || []).map((c) => ({ ...c, id: createId('cert') })),
    });
  };

  const handleGenerateSummary = async () => {
    if (!targetRole.trim() && !aiBackground.trim()) {
      showToast('Add a target role and a brief note about your background.', 'info');
      return;
    }
    setGeneratingAi(true);
    try {
      const res = await requestAiWriting({
        mode: 'summary',
        targetRole,
        experienceLevel: aiLevel,
        inputText: aiBackground,
      });
      setAiSuggestions(res.suggestions || []);
      if (res.suggestions?.[0]) setSummary(res.suggestions[0]);
      showToast('Generated editable summary suggestions.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI generation failed.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const base = createBlankResume({
        ownerId: user.uid,
        title: title.trim() || (targetRole ? `${targetRole} Resume` : 'My Resume'),
        templateId,
        targetRole: targetRole.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
      });

      const merged: ResumeDocument = {
        ...base,
        summary: summary.trim(),
        personal: {
          ...base.personal,
          ...(parsedDraft?.personal || {}),
          fullName: fullName.trim(),
          headline: targetRole.trim() || parsedDraft?.personal?.headline || '',
          email: email.trim(),
          phone: phone.trim() || parsedDraft?.personal?.phone || '',
          location: location.trim() || parsedDraft?.personal?.location || '',
        },
        experiences: parsedDraft?.experiences || [],
        education: parsedDraft?.education || [],
        skills: parsedDraft?.skills || [],
        projects: parsedDraft?.projects || [],
        certifications: parsedDraft?.certifications || [],
      };

      const saved = await createResume(merged, user.uid);
      showToast('Resume created. Autosave is active in the editor.', 'success');
      onCreated(saved);
    } catch {
      showToast('Could not create resume. Please check your connection and try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Progress Steps */}
      <div className="flex items-center justify-between gap-4 mb-8 pb-5 border-b border-slate-200/80">
        <div className="flex items-center gap-6 text-xs sm:text-sm overflow-x-auto">
          {[
            { num: 1, label: 'Choose template' },
            { num: 2, label: 'Select method' },
            { num: 3, label: 'Basic details' },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step) setStep(item.num as 1 | 2 | 3);
              }}
              className={`flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                step === item.num
                  ? 'text-slate-900 font-semibold'
                  : step > item.num
                  ? 'text-[#1E3A8A] font-medium'
                  : 'text-slate-400'
              }`}
            >
              <span className="font-mono text-xs tabular-nums">0{item.num}.</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
        >
          Cancel
        </button>
      </div>

      {/* Step 1: Choose Template */}
      {step === 1 && (
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Choose a starting template
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            You can switch templates at any time inside the editor without losing your content.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {TEMPLATES.map((tpl) => {
              const selected = templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplateId(tpl.id)}
                  className={`text-left bg-white rounded-lg border overflow-hidden transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="bg-slate-100 p-4 flex justify-center border-b border-slate-200 overflow-hidden h-52">
                    <div className="pointer-events-none shadow-sm">
                      <ResumePreview resume={getSampleResume(tpl.id)} scale={0.25} />
                    </div>
                  </div>
                  <div className="p-4 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tpl.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{tpl.category}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Select Creation Method */}
      {step === 2 && (
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            How would you like to start?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pick the fastest workflow for where your resume stands today.
          </p>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                id: 'scratch' as CreationMethod,
                icon: FileText,
                title: 'Start from scratch',
                desc: 'Open a clean structured form and fill each section step by step.',
              },
              {
                id: 'import' as CreationMethod,
                icon: Upload,
                title: 'Import existing resume',
                desc: 'Upload a PDF, DOCX, or TXT file or paste text to populate sections automatically.',
              },
              {
                id: 'ai' as CreationMethod,
                icon: Sparkles,
                title: 'Use AI assistance',
                desc: 'Describe your background and target role to draft an editable opening summary.',
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const selected = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`p-5 text-left rounded-lg border transition-colors cursor-pointer bg-white ${
                    selected
                      ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${selected ? 'text-[#1E3A8A]' : 'text-slate-500'}`} />
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{opt.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Method-specific panel */}
          {method === 'import' && (
            <div className="mt-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-900">
                  Upload PDF, DOCX, or TXT file
                </label>
                <p className="text-xs text-slate-500 mt-0.5">
                  Parsed content is placed into editable fields—nothing is fabricated.
                </p>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  disabled={importing}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                  }}
                  className="mt-3 block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-white file:text-slate-800 hover:file:bg-slate-50 cursor-pointer"
                />
              </div>

              <div className="border-t border-slate-100 pt-5">
                <label className="block text-sm font-medium text-slate-900">
                  Or paste plain resume text
                </label>
                <textarea
                  rows={6}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste your existing resume content here…"
                  className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
                <button
                  type="button"
                  onClick={handleTextImport}
                  disabled={importing}
                  className="mt-3 px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {importing ? 'Extracting details…' : 'Parse & continue'}
                </button>
              </div>
            </div>
          )}

          {method === 'ai' && (
            <div className="mt-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-xs font-medium text-slate-700">
                  Target role
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Junior Frontend Developer"
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Experience stage
                  <select
                    value={aiLevel}
                    onChange={(e) => setAiLevel(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="student">University student</option>
                    <option value="graduate">Fresh graduate</option>
                    <option value="entry">Entry-level</option>
                    <option value="mid">Mid-level professional</option>
                    <option value="senior">Senior / Lead</option>
                    <option value="career_switch">Career transition</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Your actual background (skills, coursework, experience notes)
                <textarea
                  rows={4}
                  value={aiBackground}
                  onChange={(e) => setAiBackground(e.target.value)}
                  placeholder="Share only true details—e.g. BSc Computer Science student, built React/Node capstone project, 6-month internship…"
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
              </label>
              <button
                type="button"
                onClick={handleGenerateSummary}
                disabled={generatingAi}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
              >
                {generatingAi ? 'Drafting options…' : 'Draft summary options'}
              </button>

              {aiSuggestions.length > 0 && (
                <div className="pt-3 space-y-2">
                  <div className="text-xs font-medium text-slate-600">Select a starting draft (editable in the next step):</div>
                  {aiSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSummary(s)}
                      className={`w-full text-left p-3 text-sm rounded-md border transition-colors cursor-pointer ${
                        summary === s
                          ? 'border-[#1E3A8A] bg-blue-50/40 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 cursor-pointer"
            >
              <span>Continue to details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Basic Details */}
      {step === 3 && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Confirm initial details
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {parsedDraft
                ? `Imported ${parsedDraft.experiences?.length || 0} experience entries, ${parsedDraft.education?.length || 0} education entries, and ${parsedDraft.skills?.length || 0} skills.`
                : 'Fill in the basics below—every section can be expanded inside the editor.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-700">
              Resume title (internal label)
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="e.g. Product Manager Master Resume"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Target role / headline
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                maxLength={120}
                placeholder="e.g. Software Engineer"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Full name
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={120}
                required
                placeholder="Your full name"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                placeholder="you@example.com"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Phone (optional)
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={50}
                placeholder="+1 (555) 000-0000"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Location (optional)
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={140}
                placeholder="City, Country"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Professional summary (optional)
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={4000}
              placeholder="A brief 2–3 sentence overview of your experience and goals…"
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Creating resume…' : 'Open Resume Editor'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
