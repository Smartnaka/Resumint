import { auth } from './firebase';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI features.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data;
}

export type WritingMode = 'summary' | 'experience' | 'skills' | 'project' | 'grammar';

export interface WritingResponse {
  suggestions: string[];
  notes: string;
}

export function requestAiWriting(params: {
  mode: WritingMode;
  targetRole?: string;
  experienceLevel?: string;
  inputText?: string;
  contextSummary?: string;
}): Promise<WritingResponse> {
  return postJson<WritingResponse>('/api/ai/writing', params);
}

export interface AtsCheckResponse {
  overallScore: number;
  summaryNote: string;
  formattingIssues: string[];
  missingSections: string[];
  keywordSuggestions: string[];
  recommendations: string[];
}

export function requestAtsCheck(params: {
  resumeTitle: string;
  targetRole?: string;
  resumeText?: string;
  base64Pdf?: string;
  mimeType?: 'application/pdf';
}): Promise<AtsCheckResponse> {
  return postJson<AtsCheckResponse>('/api/ai/ats-check', params);
}

export interface JobAnalyzeResponse {
  jobTitle: string;
  company: string;
  matchScore: number;
  presentSkills: string[];
  missingKeywords: string[];
  relevantExperience: string[];
  suggestedImprovements: string[];
  recommendedSummary: string;
}

export function requestJobAnalysis(params: {
  resumeText: string;
  jobDescription: string;
  targetRole?: string;
}): Promise<JobAnalyzeResponse> {
  return postJson<JobAnalyzeResponse>('/api/ai/job-analyze', params);
}

export interface ParsedResumeResponse {
  title: string;
  targetRole: string;
  summary: string;
  personal: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    website: string;
    linkedin: string;
    github: string;
    portfolio: string;
  };
  experiences: Array<{
    role: string;
    company: string;
    location: string;
    startDate: string;
    endDate: string;
    current: boolean;
    bullets: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    field: string;
    location: string;
    startDate: string;
    endDate: string;
    gpa: string;
    details: string;
  }>;
  skills: Array<{ name: string; category: string }>;
  projects: Array<{
    name: string;
    role: string;
    url: string;
    technologies: string;
    bullets: string[];
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    date: string;
    credentialId: string;
  }>;
}

export function requestParseResume(params: {
  resumeText?: string;
  base64Pdf?: string;
  mimeType?: 'application/pdf';
}): Promise<ParsedResumeResponse> {
  return postJson<ParsedResumeResponse>('/api/ai/parse-resume', params);
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read uploaded file.'));
    reader.readAsDataURL(file);
  });
}
