# Resumint

Resumint is an AI-assisted resume builder for creating, editing, and tailoring professional, ATS-friendly resumes. It provides a public product website and a separate authenticated workspace.

**Public website:** https://resumint.cv  
**Application:** https://app.resumint.cv

## What it does

- Create resumes using six resume templates.
- Edit resume details across personal information, experience, education, skills, projects, and certifications.
- Save and manage multiple resumes.
- Import resume content from pasted text or PDF.
- Review resume structure and ATS-readability with an automated diagnostic.
- Compare a resume with a job description and identify relevant skills, missing keywords, and improvement areas.
- Use AI writing assistance for summaries, experience bullets, skills, projects, and grammar.
- Export resumes as PDF or Word documents.

AI-generated suggestions are intended to support editing. Users should review all content and verify that every claim in a resume is accurate.

## Product structure

The repository contains both the public marketing pages and the authenticated application. Vercel builds the same repository twice:

| Deployment | Domain | Build setting |
| --- | --- | --- |
| Marketing website | https://resumint.cv | `VITE_APP_MODE=marketing` |
| Application | https://app.resumint.cv | `VITE_APP_MODE=app` |

Both deployments use the same Git repository and build command. The frontend uses the build-time `VITE_APP_MODE` value to decide which routes belong on each hostname.

## Tech stack

- React 19
- TypeScript
- Vite 8
- Tailwind CSS 4
- Firebase Authentication
- Cloud Firestore
- Google Gemini API
- Express
- Zod
- jsPDF and docx for document exports

## Getting started

### Requirements

- Node.js compatible with Vite 8
- npm
- A Firebase project configured for Authentication and Cloud Firestore
- A Google Gemini API key for AI features

### Install dependencies

```bash
git clone https://github.com/Smartnaka/Resumint.git
cd Resumint
npm install
```

### Configure environment variables

Create a local `.env` file using `.env.example` as a reference.

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000

VITE_APP_MODE=app
VITE_APP_ORIGIN=https://app.resumint.cv
```

The Firebase client configuration is provided through the repository's Firebase app configuration. Make sure your Firebase project has the required Authentication providers enabled and Firestore configured.

Never commit real API keys or private credentials.

### Run locally

```bash
npm run dev
```

The Express server starts the Vite development middleware and serves the app locally, normally at http://localhost:3000.

### Build

```bash
npm run build
```

The production frontend is generated in the `dist` directory.

### Type-check

```bash
npm run lint
```

## AI API

The Express server exposes the following authenticated endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Basic server health check |
| POST | `/api/ai/writing` | Generate or improve resume content |
| POST | `/api/ai/ats-check` | Analyse ATS readability and resume structure |
| POST | `/api/ai/job-analyze` | Compare a resume with a job description |
| POST | `/api/ai/parse-resume` | Extract structured resume data from text or PDF |

AI endpoints require a valid Firebase ID token in the request's `Authorization: Bearer <token>` header. The Gemini API key is kept on the server and should never be exposed in frontend code.

## Deployment notes

The frontend build and the Express API are separate deployment concerns.

- Deploy the Vite frontend to both Vercel projects using the settings in the Product structure table.
- Configure `VITE_APP_ORIGIN` to point to the application hostname in both frontend projects.
- Configure `VITE_APP_MODE` separately for each project. These are build-time variables, so redeploy after changing them.
- The Express server in `server.ts` must also run in a Node.js hosting environment that supports the API routes. A static Vite deployment does not automatically deploy this Express server.
- Configure `GEMINI_API_KEY` and the server's `APP_URL` in the backend hosting environment.
- Ensure the frontend's API requests are routed to the live backend if the frontend and Express server are hosted separately.

## Repository layout

```text
.
├── public/                 # Public static assets and social preview image
├── src/
│   ├── components/         # Shared UI and layout components
│   ├── context/            # Authentication context
│   ├── lib/                # Firebase, Firestore, and SEO helpers
│   ├── pages/              # Marketing and application pages
│   ├── services/           # Client-side service modules
│   └── types/              # TypeScript types
├── index.html              # HTML shell and social metadata
├── server.ts               # Express API and local development server
├── vite.config.ts          # Vite configuration
└── package.json
```

## Security and data handling

- AI requests are authenticated using Firebase ID tokens.
- Gemini credentials are read by the server from environment variables.
- Request payloads are validated with Zod.
- AI prompts instruct the model not to invent candidate experience, qualifications, dates, or achievements.
- Review generated content before using it in an application.

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and run the available checks.
4. Open a pull request with a clear description of the change.

## License

The source files include Apache-2.0 licensing headers. Confirm the repository's intended project-wide license before redistributing the project.
