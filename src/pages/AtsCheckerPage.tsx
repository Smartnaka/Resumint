import { useEffect, useState } from 'react';
import mammoth from 'mammoth';
import { Upload, FileCheck2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ResumeDocument, AtsReport } from '../types/resume';
import { serializeResumeToText, formatRelativeDate } from '../lib/resumeUtils';
import { requestAtsCheck, fileToBase64, type AtsCheckResponse } from '../lib/aiClient';
import { saveAtsReport, listAtsReports } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

export function AtsCheckerPage({ resumes }: { resumes: ResumeDocument[] }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [sourceMode, setSourceMode] = useState<'saved' | 'upload'>(
    resumes.length > 0 ? 'saved' : 'upload'
  );
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id || '');
  const [targetRole, setTargetRole] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');

  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AtsCheckResponse | null>(null);
  const [history, setHistory] = useState<AtsReport[]>([]);

  useEffect(() => {
    if (!selectedResumeId && resumes[0]?.id) {
      setSelectedResumeId(resumes[0].id);
    }
  }, [resumes, selectedResumeId]);

  useEffect(() => {
    if (!user) return;
    listAtsReports(user.uid)
      .then(setHistory)
      .catch(() => {});
  }, [user]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAnalyzing(true);
    setResult(null);

    try {
      let title = 'Uploaded Resume';
      let response: AtsCheckResponse;

      if (sourceMode === 'saved') {
        const chosen = resumes.find((r) => r.id === selectedResumeId);
        if (!chosen) {
          showToast('Please select a resume first.', 'info');
          setAnalyzing(false);
          return;
        }
        title = chosen.title;
        response = await requestAtsCheck({
          resumeTitle: chosen.title,
          targetRole: targetRole || chosen.targetRole,
          resumeText: serializeResumeToText(chosen),
        });
      } else if (uploadedFile) {
        title = uploadedFile.name;
        if (
          uploadedFile.type === 'application/pdf' ||
          uploadedFile.name.toLowerCase().endsWith('.pdf')
        ) {
          const base64Pdf = await fileToBase64(uploadedFile);
          response = await requestAtsCheck({
            resumeTitle: uploadedFile.name,
            targetRole,
            base64Pdf,
            mimeType: 'application/pdf',
          });
        } else if (uploadedFile.name.toLowerCase().endsWith('.docx')) {
          const buf = await uploadedFile.arrayBuffer();
          const extracted = await mammoth.extractRawText({ arrayBuffer: buf });
          response = await requestAtsCheck({
            resumeTitle: uploadedFile.name,
            targetRole,
            resumeText: extracted.value,
          });
        } else {
          const text = await uploadedFile.text();
          response = await requestAtsCheck({
            resumeTitle: uploadedFile.name,
            targetRole,
            resumeText: text,
          });
        }
      } else if (pastedText.trim()) {
        title = 'Pasted Resume Text';
        response = await requestAtsCheck({
          resumeTitle: title,
          targetRole,
          resumeText: pastedText,
        });
      } else {
        showToast('Upload a file or paste resume text to analyze.', 'info');
        setAnalyzing(false);
        return;
      }

      setResult(response);
      const saved = await saveAtsReport({ ...response, resumeTitle: title }, user.uid);
      setHistory((prev) => [saved, ...prev.slice(0, 14)]);
      showToast('ATS analysis complete.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Analyze resume structure</h2>
            <p className="text-xs text-slate-500 mt-1">
              Check section completeness, contact details, formatting clarity, and role keyword coverage.
            </p>
          </div>

          <div className="flex gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setSourceMode('saved')}
              className={`flex-1 py-1.5 text-xs font-medium rounded cursor-pointer ${
                sourceMode === 'saved' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Saved resume
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`flex-1 py-1.5 text-xs font-medium rounded cursor-pointer ${
                sourceMode === 'upload' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload / paste
            </button>
          </div>

          {sourceMode === 'saved' ? (
            resumes.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 border border-dashed border-slate-200 rounded text-center">
                No saved resumes yet. Switch to Upload / paste to check an external file.
              </p>
            ) : (
              <label className="block text-xs font-medium text-slate-700">
                Select resume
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
            )
          ) : (
            <div className="space-y-4">
              <label className="block border border-dashed border-slate-300 rounded-md p-4 text-center hover:border-slate-400 cursor-pointer">
                <Upload className="w-5 h-5 text-slate-400 mx-auto" />
                <span className="block mt-2 text-xs font-medium text-slate-700">
                  {uploadedFile ? uploadedFile.name : 'Choose PDF, DOCX, or TXT file'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="sr-only"
                  onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Or paste resume text
                <textarea
                  rows={5}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste full resume content…"
                  className="mt-1.5 w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
                />
              </label>
            </div>
          )}

          <label className="block text-xs font-medium text-slate-700">
            Target role (optional)
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Data Analyst, Backend Engineer"
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>

          <button
            type="submit"
            disabled={analyzing}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {analyzing ? 'Analyzing resume…' : 'Run ATS Check'}
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Diagnostic scores highlight readability and structure improvements only. They do not guarantee ATS passage or hiring outcomes.
          </p>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          {!result ? (
            <div className="py-14 text-center">
              <FileCheck2 className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">Ready to inspect</h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Select a saved resume or upload a document to receive formatting diagnostics, missing section checks, and keyword ideas.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Estimated compatibility score</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-bold text-slate-900 tabular-nums">
                      {Math.round(result.overallScore)}
                    </span>
                    <span className="text-sm text-slate-400 tabular-nums">/ 100</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 max-w-md leading-relaxed">
                  {result.summaryNote}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Formatting & parsing issues</span>
                  </h4>
                  {result.formattingIssues.length === 0 ? (
                    <p className="text-xs text-slate-500">No major formatting issues detected.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                      {result.formattingIssues.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">
                    Missing or sparse sections
                  </h4>
                  {result.missingSections.length === 0 ? (
                    <p className="text-xs text-slate-500">Core standard sections look present.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                      {result.missingSections.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold text-slate-900 mb-2">
                  Keyword suggestions (include only if truthfully applicable)
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {result.keywordSuggestions.length > 0
                    ? result.keywordSuggestions.join(' · ')
                    : 'No additional keyword gaps flagged.'}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  <span>Actionable recommendations</span>
                </h4>
                <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4">
                  {result.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved History Table */}
      {history.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">Recent ATS reports</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 text-left">
                <tr>
                  <th className="px-6 py-2.5 font-medium">Document</th>
                  <th className="px-6 py-2.5 font-medium text-right">Estimate</th>
                  <th className="px-6 py-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr
                    key={h.id}
                    onClick={() => setResult(h)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-6 py-3 font-medium text-slate-900">{h.resumeTitle}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700">
                      {h.overallScore} / 100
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
