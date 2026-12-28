import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Initialize shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

// Cache Google's public x509 certs for Firebase ID token verification
let certCache: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache.expiresAt > now && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch auth verification certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  certCache = {
    certs,
    expiresAt: now + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

function base64UrlToBuffer(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedUser {
  uid: string;
  email: string;
}

async function verifyFirebaseToken(token: string): Promise<VerifiedUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Token subject missing');
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const isValid = verifier.verify(cert, base64UrlToBuffer(signatureB64));
  if (!isValid) {
    throw new Error('Invalid token signature');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
  };
}

interface AuthedRequest extends Request {
  user?: VerifiedUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to use this feature.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }
  try {
    req.user = await verifyFirebaseToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Your session expired or could not be verified. Please sign in again.' });
  }
}

function handleGeminiError(res: Response, error: unknown, fallbackMessage: string): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Gemini API error:', message);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    res.status(502).json({
      error: 'AI service credentials could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI usage limit reached right now. Please wait a moment and try again.',
    });
    return;
  }
  res.status(502).json({ error: fallbackMessage });
}

function ensureGeminiConfigured(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets to enable AI features.',
    });
    return false;
  }
  return true;
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

// ---------- Validation Schemas ----------
const writingSchema = z.object({
  mode: z.enum(['summary', 'experience', 'skills', 'project', 'grammar']),
  targetRole: z.string().max(150).optional().default(''),
  experienceLevel: z.string().max(80).optional().default(''),
  inputText: z.string().max(6000).optional().default(''),
  contextSummary: z.string().max(6000).optional().default(''),
});

const atsSchema = z.object({
  resumeTitle: z.string().max(160).optional().default('Untitled Resume'),
  targetRole: z.string().max(160).optional().default(''),
  resumeText: z.string().max(30000).optional().default(''),
  base64Pdf: z.string().max(6_000_000).optional(),
  mimeType: z.enum(['application/pdf']).optional(),
});

const jobAnalyzeSchema = z.object({
  resumeText: z.string().min(10).max(30000),
  jobDescription: z.string().min(20).max(20000),
  targetRole: z.string().max(160).optional().default(''),
});

const parseResumeSchema = z.object({
  resumeText: z.string().max(30000).optional().default(''),
  base64Pdf: z.string().max(6_000_000).optional(),
  mimeType: z.enum(['application/pdf']).optional(),
});

const GROUNDING_RULE =
  'STRICT TRUTH RULE: Never invent, fabricate, or assume employment history, employers, job titles, degrees, certifications, dates, metrics, percentages, dollar figures, or achievements that were not explicitly provided by the user. If a quantified metric would strengthen a bullet, suggest a clear placeholder like "[X%]" or "[number]" so the user can fill in their real figure.';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '7mb' }));

// Security headers (iframe-friendly: omit X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// 1. AI Writing Assistant
app.post('/api/ai/writing', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;
  const parsed = writingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input parameters for writing assistant.' });
    return;
  }

  const { mode, targetRole, experienceLevel, inputText, contextSummary } = parsed.data;

  const modeInstructions: Record<string, string> = {
    summary:
      'Generate 3 distinct, concise, ATS-friendly professional summary options (2–3 sentences each). Ground every phrase strictly in the provided background. If the user has limited experience (student/graduate), emphasize coursework, projects, and transferable strengths.',
    experience:
      'Rewrite the provided work experience notes or bullet points into crisp, action-verb-led, achievement-focused bullet points. Provide 1–2 improved bullet options per original point without fabricating metrics or facts. Use neutral placeholders like [X%] only when helpful.',
    skills:
      'Suggest relevant, realistic hard skills, tools, and domain competencies for the target role. Return each skill as a clean short suggestion grouped logically in the rationale. Never claim the user already holds a certification.',
    project:
      'Rewrite the project description into 2–3 clear, professional resume bullets highlighting purpose, stack/methods actually mentioned, and concrete outcome without inventing fake numbers.',
    grammar:
      'Correct grammar, spelling, punctuation, passive voice, and awkward phrasing while preserving every original fact exactly. Return a clean edited version and a brief note listing what improved.',
  };

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction: `You are a senior career editor helping candidates write clear, grounded, ATS-friendly resumes. ${GROUNDING_RULE} Task: ${modeInstructions[mode]}`,
      input: [
        `Mode: ${mode}`,
        `Target role: ${targetRole || 'Not specified'}`,
        `Experience level: ${experienceLevel || 'Not specified'}`,
        `User input:\n${inputText || '(empty)'}`,
        contextSummary ? `Verified resume context:\n${contextSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestions: {
              type: 'array',
              items: { type: 'string' },
              description: 'Editable text suggestions ready to review and insert.',
            },
            notes: {
              type: 'string',
              description: 'Concise editorial explanation of what was improved and any placeholder metrics the user should verify.',
            },
          },
          required: ['suggestions', 'notes'],
        },
      },
    });

    const data = safeJsonParse<{ suggestions: string[]; notes: string }>(interaction.output_text, {
      suggestions: [],
      notes: 'Could not parse suggestions. Please try again.',
    });
    res.json(data);
  } catch (error) {
    handleGeminiError(res, error, 'Could not generate writing suggestions right now.');
  }
});

// 2. ATS Resume Checker
app.post('/api/ai/ats-check', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;
  const parsed = atsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ATS check payload.' });
    return;
  }

  const { resumeTitle, targetRole, resumeText, base64Pdf, mimeType } = parsed.data;
  if (!resumeText.trim() && !base64Pdf) {
    res.status(400).json({ error: 'Provide resume text or upload a PDF document to analyze.' });
    return;
  }

  const promptText = `Analyze this resume for Applicant Tracking System (ATS) readability, section completeness, contact details, formatting risks, and role keyword clarity.
Resume title: ${resumeTitle}
Target role: ${targetRole || 'General / inferred from resume'}
Be honest, practical, and specific. Do NOT claim the score guarantees hiring or ATS success.`;

  try {
    const contentBlocks: Array<
      | { type: 'document'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];

    if (base64Pdf && mimeType === 'application/pdf') {
      contentBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: base64Pdf,
      });
    }
    contentBlocks.push({
      type: 'text',
      text: resumeText.trim() ? `${promptText}\n\nResume text:\n${resumeText}` : promptText,
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction: `You are an experienced technical recruiter and ATS parsing specialist. ${GROUNDING_RULE} Score fairly between 0 and 100 based on structural clarity, completeness, and keyword alignment. Clearly note that this is an automated diagnostic estimate, not a guarantee.`,
      input: contentBlocks,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'number', description: 'Compatibility estimate from 0 to 100.' },
            summaryNote: { type: 'string', description: '2-3 sentence overall diagnostic summary.' },
            formattingIssues: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific formatting, contact info, or parsing issues found.',
            },
            missingSections: {
              type: 'array',
              items: { type: 'string' },
              description: 'Recommended standard sections missing or sparse.',
            },
            keywordSuggestions: {
              type: 'array',
              items: { type: 'string' },
              description: 'Relevant role keywords the candidate could add if truthfully applicable.',
            },
            recommendations: {
              type: 'array',
              items: { type: 'string' },
              description: 'Concrete, prioritized improvement actions.',
            },
          },
          required: [
            'overallScore',
            'summaryNote',
            'formattingIssues',
            'missingSections',
            'keywordSuggestions',
            'recommendations',
          ],
        },
      },
    });

    const result = safeJsonParse(interaction.output_text, {
      overallScore: 0,
      summaryNote: 'Analysis could not be completed. Please try again.',
      formattingIssues: [] as string[],
      missingSections: [] as string[],
      keywordSuggestions: [] as string[],
      recommendations: [] as string[],
    });
    res.json(result);
  } catch (error) {
    handleGeminiError(res, error, 'Could not complete the ATS analysis right now.');
  }
});

// 3. Job Description Analyser
app.post('/api/ai/job-analyze', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;
  const parsed = jobAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide both a resume and a full job description (at least 20 characters).' });
    return;
  }

  const { resumeText, jobDescription, targetRole } = parsed.data;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction: `You compare a candidate's actual resume against a target job description. ${GROUNDING_RULE} Identify truthful overlaps, missing keywords (reminding the user only to include skills they genuinely possess), relevant experience entries to emphasize, concrete edits, and an adjusted professional summary strictly grounded in the candidate's existing resume.`,
      input: `Target role hint: ${targetRole || 'Extract from job description'}\n\nRESUME:\n${resumeText}\n\nJOB DESCRIPTION:\n${jobDescription}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            jobTitle: { type: 'string' },
            company: { type: 'string' },
            matchScore: { type: 'number', description: 'Alignment estimate 0 to 100.' },
            presentSkills: { type: 'array', items: { type: 'string' } },
            missingKeywords: { type: 'array', items: { type: 'string' } },
            relevantExperience: { type: 'array', items: { type: 'string' } },
            suggestedImprovements: { type: 'array', items: { type: 'string' } },
            recommendedSummary: { type: 'string' },
          },
          required: [
            'jobTitle',
            'company',
            'matchScore',
            'presentSkills',
            'missingKeywords',
            'relevantExperience',
            'suggestedImprovements',
            'recommendedSummary',
          ],
        },
      },
    });

    const result = safeJsonParse(interaction.output_text, {
      jobTitle: targetRole || 'Target Role',
      company: '',
      matchScore: 0,
      presentSkills: [] as string[],
      missingKeywords: [] as string[],
      relevantExperience: [] as string[],
      suggestedImprovements: [] as string[],
      recommendedSummary: '',
    });
    res.json(result);
  } catch (error) {
    handleGeminiError(res, error, 'Could not analyze the job description right now.');
  }
});

// 4. Resume Parser / Importer
app.post('/api/ai/parse-resume', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!ensureGeminiConfigured(res)) return;
  const parsed = parseResumeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid resume import payload.' });
    return;
  }

  const { resumeText, base64Pdf, mimeType } = parsed.data;
  if (!resumeText.trim() && !base64Pdf) {
    res.status(400).json({ error: 'Paste resume text or upload a PDF file to import.' });
    return;
  }

  try {
    const contentBlocks: Array<
      | { type: 'document'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];
    if (base64Pdf && mimeType === 'application/pdf') {
      contentBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: base64Pdf,
      });
    }
    contentBlocks.push({
      type: 'text',
      text: `Extract structured resume fields accurately from this document. Leave missing fields as empty strings or empty arrays. ${resumeText.trim() ? `\n\nDocument text:\n${resumeText}` : ''}`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction: `You are an accurate document parser. ${GROUNDING_RULE} Extract only information explicitly present in the source resume.`,
      input: contentBlocks,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            targetRole: { type: 'string' },
            summary: { type: 'string' },
            personal: {
              type: 'object',
              properties: {
                fullName: { type: 'string' },
                headline: { type: 'string' },
                email: { type: 'string' },
                phone: { type: 'string' },
                location: { type: 'string' },
                website: { type: 'string' },
                linkedin: { type: 'string' },
                github: { type: 'string' },
                portfolio: { type: 'string' },
              },
              required: ['fullName', 'headline', 'email', 'phone', 'location', 'website', 'linkedin', 'github', 'portfolio'],
            },
            experiences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  role: { type: 'string' },
                  company: { type: 'string' },
                  location: { type: 'string' },
                  startDate: { type: 'string' },
                  endDate: { type: 'string' },
                  current: { type: 'boolean' },
                  bullets: { type: 'array', items: { type: 'string' } },
                },
                required: ['role', 'company', 'location', 'startDate', 'endDate', 'current', 'bullets'],
              },
            },
            education: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  institution: { type: 'string' },
                  degree: { type: 'string' },
                  field: { type: 'string' },
                  location: { type: 'string' },
                  startDate: { type: 'string' },
                  endDate: { type: 'string' },
                  gpa: { type: 'string' },
                  details: { type: 'string' },
                },
                required: ['institution', 'degree', 'field', 'location', 'startDate', 'endDate', 'gpa', 'details'],
              },
            },
            skills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  category: { type: 'string' },
                },
                required: ['name', 'category'],
              },
            },
            projects: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  role: { type: 'string' },
                  url: { type: 'string' },
                  technologies: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                },
                required: ['name', 'role', 'url', 'technologies', 'bullets'],
              },
            },
            certifications: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  issuer: { type: 'string' },
                  date: { type: 'string' },
                  credentialId: { type: 'string' },
                },
                required: ['name', 'issuer', 'date', 'credentialId'],
              },
            },
          },
          required: ['title', 'targetRole', 'summary', 'personal', 'experiences', 'education', 'skills', 'projects', 'certifications'],
        },
      },
    });

    const data = safeJsonParse(interaction.output_text, null);
    if (!data) {
      res.status(502).json({ error: 'Could not extract structured details from the resume. Try pasting plain text.' });
      return;
    }
    res.json(data);
  } catch (error) {
    handleGeminiError(res, error, 'Could not parse resume right now.');
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client and unconditionally attempts a WebSocket
    // connection to port 24678 even when hmr/ws are false in middlewareMode.
    // Keep client helpers (updateStyle, createHotContext) intact while skipping connect.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const code = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in middleware mode */'
        );
        res.setHeader('Cache-Control', 'no-cache');
        res.type('application/javascript').send(code);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      const indexFile = path.join(distPath, 'index.html');
      const rawAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
      let appOrigin = '';
      if (rawAppUrl) {
        try {
          appOrigin = new URL(rawAppUrl).origin;
        } catch {
          appOrigin = '';
        }
      }
      app.use(express.static(distPath, { index: false }));
      app.get('*', (_req, res) => {
        if (appOrigin && fs.existsSync(indexFile)) {
          const html = fs
            .readFileSync(indexFile, 'utf8')
            .replaceAll('content="/og-image.jpg"', `content="${appOrigin}/og-image.jpg"`);
          res.type('html').send(html);
          return;
        }
        res.sendFile(indexFile);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Resumint server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
