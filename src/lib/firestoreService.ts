import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { createId, sanitizeResumePayload } from './resumeUtils';
import type {
  ResumeDocument,
  ResumeVersion,
  UserProfile,
  AtsReport,
  JobAnalysis,
  ExperienceLevel,
} from '../types/resume';

// ---------- User Profile ----------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
}): Promise<UserProfile> {
  const existing = await getUserProfile(params.uid);
  if (existing) return existing;

  const profile: UserProfile = {
    uid: params.uid,
    email: params.email.slice(0, 254),
    displayName: (params.displayName || params.email.split('@')[0] || 'User').slice(0, 120),
    photoUrl: (params.photoUrl || '').slice(0, 1000),
    targetRole: '',
    experienceLevel: 'mid',
  };
  const path = `users/${params.uid}`;
  try {
    await setDoc(doc(db, 'users', params.uid), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    targetRole: string;
    experienceLevel: ExperienceLevel;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.slice(0, 120),
      targetRole: updates.targetRole.slice(0, 120),
      experienceLevel: updates.experienceLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Resumes ----------
export async function listUserResumes(uid: string): Promise<ResumeDocument[]> {
  const path = 'resumes';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as ResumeDocument);
    items.sort((a, b) => {
      const getMs = (v: unknown) => {
        if (v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
          return (v as { toMillis: () => number }).toMillis();
        }
        return 0;
      };
      return getMs(b.updatedAt) - getMs(a.updatedAt);
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getResumeById(resumeId: string): Promise<ResumeDocument | null> {
  const path = `resumes/${resumeId}`;
  try {
    const snap = await getDoc(doc(db, 'resumes', resumeId));
    if (!snap.exists()) return null;
    return snap.data() as ResumeDocument;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createResume(resume: ResumeDocument, ownerId: string): Promise<ResumeDocument> {
  const clean = sanitizeResumePayload(resume, ownerId);
  const path = `resumes/${clean.id}`;
  try {
    await setDoc(doc(db, 'resumes', clean.id), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveResume(resume: ResumeDocument, ownerId: string): Promise<ResumeDocument> {
  const clean = sanitizeResumePayload(resume, ownerId);
  const path = `resumes/${clean.id}`;
  const ref = doc(db, 'resumes', clean.id);
  const { id: _id, ownerId: _ownerId, createdAt: _createdAt, updatedAt: _updatedAt, ...mutableFields } = clean;
  try {
    await updateDoc(ref, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'not-found' || code === 'permission-denied') {
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return clean;
        }
      } catch {
        // Fall through to report original update failure with full context
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteResume(resumeId: string): Promise<void> {
  const path = `resumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, 'resumes', resumeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function duplicateResume(source: ResumeDocument, ownerId: string): Promise<ResumeDocument> {
  const copy: ResumeDocument = {
    ...source,
    id: createId('res'),
    title: `${source.title.slice(0, 108)} (Copy)`,
    isTailored: false,
    parentResumeId: '',
    tailoredForCompany: '',
  };
  return createResume(copy, ownerId);
}

// ---------- Resume Versions ----------
export async function saveResumeVersion(
  resume: ResumeDocument,
  ownerId: string,
  label: string
): Promise<ResumeVersion> {
  const versionId = createId('ver');
  const path = `resumes/${resume.id}/versions/${versionId}`;
  const clean = sanitizeResumePayload(resume, ownerId);
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...snapshotObj } = clean;
  const serializedSnapshot = JSON.stringify(snapshotObj);
  const snapshotJson = serializedSnapshot.length <= 240000 ? serializedSnapshot : '';
  const payload: ResumeVersion = {
    id: versionId,
    ownerId,
    resumeId: resume.id,
    label: label.trim().slice(0, 120) || 'Manual Snapshot',
    templateId: clean.templateId,
    summary: clean.summary.slice(0, 4000),
    completionScore: clean.completionScore,
    snapshotJson,
  };
  try {
    await setDoc(doc(db, 'resumes', resume.id, 'versions', versionId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { ...payload, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listResumeVersions(resumeId: string, ownerId: string): Promise<ResumeVersion[]> {
  const path = `resumes/${resumeId}/versions`;
  try {
    const q = query(
      collection(db, 'resumes', resumeId, 'versions'),
      where('ownerId', '==', ownerId),
      limit(25)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as ResumeVersion);
    const toMs = (v: unknown) => {
      if (v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
        return (v as { toMillis: () => number }).toMillis();
      }
      if (v instanceof Date) return v.getTime();
      return 0;
    };
    items.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteResumeVersion(resumeId: string, versionId: string): Promise<void> {
  const path = `resumes/${resumeId}/versions/${versionId}`;
  try {
    await deleteDoc(doc(db, 'resumes', resumeId, 'versions', versionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- ATS Reports ----------
export async function saveAtsReport(
  report: Omit<AtsReport, 'id' | 'ownerId' | 'createdAt'>,
  ownerId: string
): Promise<AtsReport> {
  const id = createId('ats');
  const path = `atsReports/${id}`;
  const clean: AtsReport = {
    id,
    ownerId,
    resumeTitle: (report.resumeTitle || 'Resume Check').slice(0, 160),
    overallScore: Math.min(100, Math.max(0, Math.round(Number(report.overallScore) || 0))),
    summaryNote: (report.summaryNote || '').slice(0, 1500),
    formattingIssues: (report.formattingIssues || []).slice(0, 30).map((s) => String(s).slice(0, 200)),
    missingSections: (report.missingSections || []).slice(0, 20).map((s) => String(s).slice(0, 200)),
    keywordSuggestions: (report.keywordSuggestions || []).slice(0, 40).map((s) => String(s).slice(0, 200)),
    recommendations: (report.recommendations || []).slice(0, 30).map((s) => String(s).slice(0, 200)),
  };
  try {
    await setDoc(doc(db, 'atsReports', id), {
      ...clean,
      createdAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAtsReports(ownerId: string): Promise<AtsReport[]> {
  const path = 'atsReports';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AtsReport);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Job Analyses ----------
export async function saveJobAnalysis(
  analysis: Omit<JobAnalysis, 'id' | 'ownerId' | 'createdAt'>,
  ownerId: string
): Promise<JobAnalysis> {
  const id = createId('job');
  const path = `jobAnalyses/${id}`;
  const clean: JobAnalysis = {
    id,
    ownerId,
    resumeId: (analysis.resumeId || '').slice(0, 128),
    jobTitle: (analysis.jobTitle || 'Target Role').slice(0, 160),
    company: (analysis.company || '').slice(0, 120),
    matchScore: Math.min(100, Math.max(0, Math.round(Number(analysis.matchScore) || 0))),
    presentSkills: (analysis.presentSkills || []).slice(0, 50).map((s) => String(s).slice(0, 200)),
    missingKeywords: (analysis.missingKeywords || []).slice(0, 50).map((s) => String(s).slice(0, 200)),
    relevantExperience: (analysis.relevantExperience || []).slice(0, 30).map((s) => String(s).slice(0, 200)),
    suggestedImprovements: (analysis.suggestedImprovements || []).slice(0, 30).map((s) => String(s).slice(0, 200)),
    recommendedSummary: (analysis.recommendedSummary || '').slice(0, 3000),
  };
  try {
    await setDoc(doc(db, 'jobAnalyses', id), {
      ...clean,
      createdAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listJobAnalyses(ownerId: string): Promise<JobAnalysis[]> {
  const path = 'jobAnalyses';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as JobAnalysis);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
