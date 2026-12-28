export type TemplateId =
  | 'modern'
  | 'corporate'
  | 'minimalist'
  | 'executive'
  | 'technical'
  | 'graduate';

export type ExperienceLevel =
  | 'student'
  | 'graduate'
  | 'entry'
  | 'mid'
  | 'senior'
  | 'executive'
  | 'career_switch';

export type PageSize = 'a4' | 'letter';
export type LayoutMode = 'single' | 'sidebar' | 'compact';

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface ResumeStyle {
  fontFamily: string;
  fontSize: number; // pt (8..14)
  primaryColor: string; // #rrggbb
  textColor: string; // #rrggbb
  lineHeight: number; // 1.1..2.0
  marginMm: number; // 8..28
  sectionSpacing: number; // px (6..28)
  pageSize: PageSize;
  layoutMode: LayoutMode;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa: string;
  details: string;
}

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  level: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  url: string;
  technologies: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialId: string;
}

export interface AwardItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  description: string;
}

export interface LanguageItem {
  id: string;
  language: string;
  proficiency: string;
}

export interface VolunteerItem {
  id: string;
  role: string;
  organization: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface CustomSection {
  id: string;
  title: string;
  items: Array<{
    id: string;
    heading: string;
    subheading: string;
    date: string;
    description: string;
  }>;
}

export interface ResumeDocument {
  id: string;
  ownerId: string;
  title: string;
  templateId: TemplateId;
  targetRole: string;
  isTailored: boolean;
  parentResumeId: string;
  tailoredForCompany: string;
  completionScore: number;
  personal: PersonalInfo;
  summary: string;
  sectionOrder: string[];
  hiddenSections: string[];
  style: ResumeStyle;
  experiences: ExperienceItem[];
  education: EducationItem[];
  skills: SkillItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  awards: AwardItem[];
  languages: LanguageItem[];
  volunteer: VolunteerItem[];
  customSections: CustomSection[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeVersion {
  id: string;
  ownerId: string;
  resumeId: string;
  label: string;
  templateId: TemplateId;
  summary: string;
  completionScore: number;
  snapshotJson?: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AtsReport {
  id: string;
  ownerId: string;
  resumeTitle: string;
  overallScore: number;
  summaryNote: string;
  formattingIssues: string[];
  missingSections: string[];
  keywordSuggestions: string[];
  recommendations: string[];
  createdAt?: unknown;
}

export interface JobAnalysis {
  id: string;
  ownerId: string;
  resumeId: string;
  jobTitle: string;
  company: string;
  matchScore: number;
  presentSkills: string[];
  missingKeywords: string[];
  relevantExperience: string[];
  suggestedImprovements: string[];
  recommendedSummary: string;
  createdAt?: unknown;
}

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  category: string;
  audience: string;
  layoutHint: string;
  defaultFont: string;
  defaultPrimary: string;
  defaultLayout: LayoutMode;
  description: string;
}

export type AppRoute =
  | { name: 'landing' }
  | { name: 'features' }
  | { name: 'templates' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'forgot-password' }
  | { name: 'dashboard' }
  | { name: 'new' }
  | { name: 'editor'; resumeId: string }
  | { name: 'preview'; resumeId: string }
  | { name: 'ats' }
  | { name: 'job-analyzer' }
  | { name: 'ai-assistant' }
  | { name: 'settings' }
  | { name: 'not-found'; path: string };
