import type {
  ResumeDocument,
  TemplateId,
  TemplateMeta,
  ResumeStyle,
} from '../types/resume';

export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'modern',
    name: 'Modern Professional',
    category: 'Business & Product',
    audience: 'Mid-level to senior professionals across product, design, and operations',
    layoutHint: 'Header band with crisp two-column body',
    defaultFont: 'DM Sans',
    defaultPrimary: '#1E3A8A',
    defaultLayout: 'sidebar',
    description:
      'Balanced two-column hierarchy with an asymmetric contact rail, generous whitespace, and sharp typographic rhythm.',
  },
  {
    id: 'corporate',
    name: 'Classic Corporate',
    category: 'Finance, Legal & Consulting',
    audience: 'Candidates applying to traditional firms, consulting, and enterprise leadership',
    layoutHint: 'Centered serif header with single-column ruled sections',
    defaultFont: 'Source Serif 4',
    defaultPrimary: '#0F172A',
    defaultLayout: 'single',
    description:
      'Timeless single-column composition with classic serif typography, centered header, and restrained horizontal rules.',
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    category: 'Design, Strategy & Writing',
    audience: 'Specialists who prefer quiet editorial spacing and zero ornament',
    layoutHint: 'Split left-label section headings with airy right content grid',
    defaultFont: 'Manrope',
    defaultPrimary: '#334155',
    defaultLayout: 'single',
    description:
      'Swiss-inspired editorial grid placing section titles in a narrow left rail so achievements breathe cleanly on the right.',
  },
  {
    id: 'executive',
    name: 'Executive',
    category: 'Director, VP & C-Suite',
    audience: 'Senior leaders highlighting strategic scope, P&L impact, and board readiness',
    layoutHint: 'Top dark slate masthead with structured summary and highlights',
    defaultFont: 'Playfair Display',
    defaultPrimary: '#1E293B',
    defaultLayout: 'single',
    description:
      'Commanding architectural masthead paired with refined display headings and clear career progression formatting.',
  },
  {
    id: 'technical',
    name: 'Technical / Developer',
    category: 'Software & Data Engineering',
    audience: 'Engineers, SREs, ML specialists, and product developers',
    layoutHint: 'Compact left-aligned header, monospace meta, skill matrix',
    defaultFont: 'Plus Jakarta Sans',
    defaultPrimary: '#0F4C81',
    defaultLayout: 'compact',
    description:
      'Dense, scan-friendly technical layout prioritizing GitHub/portfolio links, categorized stack matrix, and project bullets.',
  },
  {
    id: 'graduate',
    name: 'Graduate / Entry-Level',
    category: 'Students & Early Career',
    audience: 'University students, recent graduates, and career transitioners',
    layoutHint: 'Education-forward single column with prominent projects rail',
    defaultFont: 'Public Sans',
    defaultPrimary: '#1E40AF',
    defaultLayout: 'single',
    description:
      'Purpose-built flow elevating education, coursework, academic projects, and volunteer leadership ahead of limited work history.',
  },
];

export const RESUME_FONT_OPTIONS = [
  { label: 'DM Sans', value: 'DM Sans' },
  { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
  { label: 'Manrope', value: 'Manrope' },
  { label: 'Public Sans', value: 'Public Sans' },
  { label: 'Source Serif 4', value: 'Source Serif 4' },
  { label: 'Lora', value: 'Lora' },
  { label: 'Playfair Display', value: 'Playfair Display' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono' },
];

export const COLOR_SWATCHES = [
  { name: 'Cobalt Ink', hex: '#1E3A8A' },
  { name: 'Slate Graphite', hex: '#0F172A' },
  { name: 'Steel Navy', hex: '#0F4C81' },
  { name: 'Charcoal', hex: '#334155' },
  { name: 'Forest Pine', hex: '#14532D' },
  { name: 'Burgundy Ink', hex: '#7F1D1D' },
];

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'awards',
  'languages',
  'volunteer',
];

export const GRADUATE_SECTION_ORDER = [
  'summary',
  'education',
  'projects',
  'skills',
  'experience',
  'certifications',
  'awards',
  'volunteer',
  'languages',
];

export const SECTION_LABELS: Record<string, string> = {
  personal: 'Personal Information',
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  awards: 'Awards',
  languages: 'Languages',
  volunteer: 'Volunteer Experience',
};

export function createId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36).slice(-5);
  return `${prefix}_${ts}${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getTemplateMeta(templateId: TemplateId): TemplateMeta {
  return TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
}

export function getDefaultStyleForTemplate(templateId: TemplateId): ResumeStyle {
  const meta = getTemplateMeta(templateId);
  return {
    fontFamily: meta.defaultFont,
    fontSize: templateId === 'technical' ? 9.5 : 10,
    primaryColor: meta.defaultPrimary,
    textColor: '#1E293B',
    lineHeight: templateId === 'technical' ? 1.38 : 1.45,
    marginMm: templateId === 'technical' ? 12 : 16,
    sectionSpacing: templateId === 'technical' ? 12 : 16,
    pageSize: 'a4',
    layoutMode: meta.defaultLayout,
  };
}

export function createBlankResume(params: {
  ownerId: string;
  title?: string;
  templateId?: TemplateId;
  targetRole?: string;
  fullName?: string;
  email?: string;
}): ResumeDocument {
  const templateId = params.templateId || 'modern';
  const resume: ResumeDocument = {
    id: createId('res'),
    ownerId: params.ownerId,
    title: (params.title || 'Untitled Resume').slice(0, 120),
    templateId,
    targetRole: (params.targetRole || '').slice(0, 120),
    isTailored: false,
    parentResumeId: '',
    tailoredForCompany: '',
    completionScore: 0,
    personal: {
      fullName: (params.fullName || '').slice(0, 120),
      headline: (params.targetRole || '').slice(0, 180),
      email: (params.email || '').slice(0, 254),
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
    summary: '',
    sectionOrder:
      templateId === 'graduate' ? [...GRADUATE_SECTION_ORDER] : [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
    style: getDefaultStyleForTemplate(templateId),
    experiences: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    awards: [],
    languages: [],
    volunteer: [],
    customSections: [],
  };
  resume.completionScore = calculateCompletionScore(resume);
  return resume;
}

/** Sample resume strictly for Template Gallery & Preview showcases (clearly labeled as sample). */
export function getSampleResume(templateId: TemplateId = 'modern'): ResumeDocument {
  const sample: ResumeDocument = {
    id: 'sample_preview',
    ownerId: 'sample',
    title: 'Sample Software Engineer Resume',
    templateId,
    targetRole: 'Senior Software Engineer',
    isTailored: false,
    parentResumeId: '',
    tailoredForCompany: '',
    completionScore: 95,
    personal: {
      fullName: 'Claire Takahashi',
      headline: 'Senior Full-Stack Engineer',
      email: 'claire.takahashi@example.com',
      phone: '+1 (415) 555-0148',
      location: 'Seattle, WA',
      website: 'clairet.example.com',
      linkedin: 'linkedin.com/in/clairetakahashi',
      github: 'github.com/clairetakahashi',
      portfolio: '',
    },
    summary:
      'Product-minded full-stack engineer with 7 years of experience building TypeScript web platforms, reliable APIs, and accessible design systems. Experienced leading cross-functional migrations that cut page latency and improved engineering deployment velocity.',
    sectionOrder:
      templateId === 'graduate' ? [...GRADUATE_SECTION_ORDER] : [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
    style: getDefaultStyleForTemplate(templateId),
    experiences: [
      {
        id: 'exp_1',
        role: 'Senior Software Engineer',
        company: 'Northwind Cloud Systems',
        location: 'Seattle, WA',
        startDate: 'Jan 2023',
        endDate: 'Present',
        current: true,
        bullets: [
          'Architected a real-time billing dashboard in React, TypeScript, and Node.js serving 42,000+ monthly business accounts.',
          'Reduced median API response time by 38% by introducing batched database queries and structured caching.',
          'Mentored four mid-level engineers through code reviews, design docs, and quarterly architecture planning.',
        ],
      },
      {
        id: 'exp_2',
        role: 'Software Engineer',
        company: 'Harborline Analytics',
        location: 'Portland, OR',
        startDate: 'Jun 2019',
        endDate: 'Dec 2022',
        current: false,
        bullets: [
          'Delivered a self-serve CSV export pipeline processing 1.2M daily rows with zero silent data loss.',
          'Partnered with product designers to consolidate 18 duplicate form views into one accessible component library.',
        ],
      },
    ],
    education: [
      {
        id: 'edu_1',
        institution: 'University of Washington',
        degree: 'B.S.',
        field: 'Computer Science',
        location: 'Seattle, WA',
        startDate: '2015',
        endDate: '2019',
        gpa: '3.8 / 4.0',
        details: 'Relevant coursework: Distributed Systems, Databases, Human-Computer Interaction.',
      },
    ],
    skills: [
      { id: 'sk_1', name: 'TypeScript', category: 'Languages', level: 'Expert' },
      { id: 'sk_2', name: 'Python', category: 'Languages', level: 'Proficient' },
      { id: 'sk_3', name: 'React', category: 'Frontend', level: 'Expert' },
      { id: 'sk_4', name: 'Tailwind CSS', category: 'Frontend', level: 'Expert' },
      { id: 'sk_5', name: 'Node.js', category: 'Backend', level: 'Expert' },
      { id: 'sk_6', name: 'PostgreSQL', category: 'Backend', level: 'Proficient' },
      { id: 'sk_7', name: 'Docker', category: 'Infrastructure', level: 'Proficient' },
      { id: 'sk_8', name: 'Automated Testing', category: 'Practices', level: 'Proficient' },
    ],
    projects: [
      {
        id: 'pr_1',
        name: 'LedgerDiff CLI',
        role: 'Creator',
        url: 'github.com/clairetakahashi/ledgerdiff',
        technologies: 'TypeScript, Node.js',
        startDate: '2024',
        endDate: 'Present',
        bullets: [
          'Built an open-source CLI tool comparing CSV financial statements with deterministic row matching.',
        ],
      },
    ],
    certifications: [
      {
        id: 'ce_1',
        name: 'Cloud Solutions Architect Associate',
        issuer: 'Demo Credential Board',
        date: '2023',
        credentialId: 'CSA-44102',
      },
    ],
    awards: [],
    languages: [
      { id: 'lg_1', language: 'English', proficiency: 'Native' },
      { id: 'lg_2', language: 'Japanese', proficiency: 'Conversational' },
    ],
    volunteer: [
      {
        id: 'vl_1',
        role: 'Volunteer Coding Mentor',
        organization: 'Cascadia Youth Tech',
        location: 'Seattle, WA',
        startDate: '2022',
        endDate: 'Present',
        description: 'Hosted monthly Saturday workshops teaching web fundamentals to first-generation college applicants.',
      },
    ],
    customSections: [],
  };
  return sample;
}

export function calculateCompletionScore(r: ResumeDocument): number {
  let score = 0;
  if (r.personal.fullName.trim()) score += 12;
  if (r.personal.email.trim()) score += 8;
  if (r.personal.phone.trim() || r.personal.location.trim()) score += 5;
  if (r.personal.headline.trim()) score += 5;
  if (r.summary.trim().length >= 60) score += 15;
  else if (r.summary.trim().length >= 15) score += 8;
  if (r.experiences.length > 0) {
    score += 20;
    const hasBullets = r.experiences.some((e) => e.bullets.some((b) => b.trim().length > 10));
    if (hasBullets) score += 5;
  }
  if (r.education.length > 0) score += 12;
  if (r.skills.length >= 4) score += 10;
  else if (r.skills.length > 0) score += 5;
  if (r.projects.length > 0 || r.certifications.length > 0 || r.volunteer.length > 0) {
    score += 8;
  }
  return Math.min(100, Math.round(score));
}

export function serializeResumeToText(r: ResumeDocument): string {
  const lines: string[] = [];
  if (r.personal.fullName) lines.push(r.personal.fullName);
  if (r.personal.headline) lines.push(r.personal.headline);
  const contact = [
    r.personal.email,
    r.personal.phone,
    r.personal.location,
    r.personal.linkedin,
    r.personal.github,
    r.personal.website,
  ].filter(Boolean);
  if (contact.length) lines.push(contact.join(' | '));

  if (r.summary.trim()) {
    lines.push('\nPROFESSIONAL SUMMARY', r.summary.trim());
  }
  if (r.experiences.length) {
    lines.push('\nWORK EXPERIENCE');
    for (const exp of r.experiences) {
      lines.push(`${exp.role} — ${exp.company} (${exp.startDate} - ${exp.current ? 'Present' : exp.endDate}) ${exp.location}`);
      for (const b of exp.bullets) {
        if (b.trim()) lines.push(`• ${b.trim()}`);
      }
    }
  }
  if (r.education.length) {
    lines.push('\nEDUCATION');
    for (const ed of r.education) {
      lines.push(`${ed.degree} ${ed.field} — ${ed.institution} (${ed.startDate} - ${ed.endDate}) ${ed.gpa ? `GPA: ${ed.gpa}` : ''}`);
      if (ed.details.trim()) lines.push(ed.details.trim());
    }
  }
  if (r.skills.length) {
    lines.push('\nSKILLS');
    lines.push(r.skills.map((s) => s.name).filter(Boolean).join(', '));
  }
  if (r.projects.length) {
    lines.push('\nPROJECTS');
    for (const p of r.projects) {
      lines.push(`${p.name} ${p.technologies ? `(${p.technologies})` : ''} ${p.url || ''}`);
      for (const b of p.bullets) {
        if (b.trim()) lines.push(`• ${b.trim()}`);
      }
    }
  }
  if (r.certifications.length) {
    lines.push('\nCERTIFICATIONS');
    for (const c of r.certifications) {
      lines.push(`${c.name} — ${c.issuer} (${c.date})`);
    }
  }
  if (r.awards.length) {
    lines.push('\nAWARDS');
    for (const a of r.awards) {
      lines.push(`${a.title} — ${a.issuer} (${a.date}): ${a.description}`);
    }
  }
  if (r.languages.length) {
    lines.push('\nLANGUAGES');
    lines.push(r.languages.map((l) => `${l.language} (${l.proficiency})`).join(', '));
  }
  if (r.volunteer.length) {
    lines.push('\nVOLUNTEER EXPERIENCE');
    for (const v of r.volunteer) {
      lines.push(`${v.role} — ${v.organization} (${v.startDate} - ${v.endDate}): ${v.description}`);
    }
  }
  for (const cs of r.customSections) {
    lines.push(`\n${cs.title.toUpperCase()}`);
    for (const item of cs.items) {
      lines.push(`${item.heading} ${item.subheading} (${item.date}) ${item.description}`);
    }
  }
  return lines.join('\n');
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed) || /^vbscript:/i.test(trimmed)) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const VALID_TEMPLATE_IDS = new Set<TemplateId>([
  'modern',
  'corporate',
  'minimalist',
  'executive',
  'technical',
  'graduate',
]);

export function sanitizeResumePayload(r: ResumeDocument, ownerId: string): ResumeDocument {
  const clamp = (val: unknown, max: number) =>
    (typeof val === 'string' ? val : '').slice(0, max);
  const clampNum = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const hexOr = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
  const cleanMapList = <T>(arr: unknown, max: number): T[] => {
    if (!Array.isArray(arr)) return [];
    return arr
      .slice(0, max)
      .filter((item): item is T => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
      .map((item) => JSON.parse(JSON.stringify(item)) as T);
  };
  const cleanStringList = (arr: unknown, max: number): string[] => {
    if (!Array.isArray(arr)) return [];
    return arr
      .slice(0, max)
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.slice(0, 120));
  };

  const personal = r.personal && typeof r.personal === 'object' ? r.personal : ({} as ResumeDocument['personal']);
  const style = r.style && typeof r.style === 'object' ? r.style : ({} as ResumeDocument['style']);
  const templateId: TemplateId = VALID_TEMPLATE_IDS.has(r.templateId) ? r.templateId : 'modern';

  const cleaned: ResumeDocument = {
    id: clamp(r.id, 128).replace(/[^a-zA-Z0-9_-]/g, '') || createId('res'),
    ownerId,
    title: clamp((typeof r.title === 'string' ? r.title.trim() : '') || 'Untitled Resume', 120),
    templateId,
    targetRole: clamp(r.targetRole, 120),
    isTailored: Boolean(r.isTailored),
    parentResumeId: clamp(r.parentResumeId, 128),
    tailoredForCompany: clamp(r.tailoredForCompany, 120),
    completionScore: 0,
    personal: {
      fullName: clamp(personal.fullName, 120),
      headline: clamp(personal.headline, 180),
      email: clamp(personal.email, 254),
      phone: clamp(personal.phone, 50),
      location: clamp(personal.location, 140),
      website: clamp(personal.website, 300),
      linkedin: clamp(personal.linkedin, 300),
      github: clamp(personal.github, 300),
      portfolio: clamp(personal.portfolio, 300),
    },
    summary: clamp(r.summary, 4000),
    sectionOrder: cleanStringList(r.sectionOrder, 25),
    hiddenSections: cleanStringList(r.hiddenSections, 25),
    style: {
      fontFamily: clamp((typeof style.fontFamily === 'string' ? style.fontFamily.trim() : '') || 'DM Sans', 60),
      fontSize: clampNum(style.fontSize, 8, 14, 10),
      primaryColor: hexOr(style.primaryColor, '#1E3A8A'),
      textColor: hexOr(style.textColor, '#1E293B'),
      lineHeight: clampNum(style.lineHeight, 1.1, 2, 1.45),
      marginMm: clampNum(style.marginMm, 8, 28, 16),
      sectionSpacing: clampNum(style.sectionSpacing, 6, 28, 16),
      pageSize: style.pageSize === 'letter' ? 'letter' : 'a4',
      layoutMode:
        style.layoutMode === 'sidebar' || style.layoutMode === 'compact'
          ? style.layoutMode
          : 'single',
    },
    experiences: cleanMapList(r.experiences, 25),
    education: cleanMapList(r.education, 15),
    skills: cleanMapList(r.skills, 60),
    projects: cleanMapList(r.projects, 20),
    certifications: cleanMapList(r.certifications, 20),
    awards: cleanMapList(r.awards, 20),
    languages: cleanMapList(r.languages, 20),
    volunteer: cleanMapList(r.volunteer, 20),
    customSections: cleanMapList(r.customSections, 10),
  };
  cleaned.completionScore = calculateCompletionScore(cleaned);
  return cleaned;
}

export function stableResumeSignature(r: ResumeDocument): string {
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = r;
  return JSON.stringify(rest);
}

export function formatRelativeDate(ts: unknown): string {
  if (!ts) return 'Just now';
  let date: Date;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  } else {
    return 'Recently';
  }
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
