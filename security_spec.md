# Security Specification — Resumint Firestore Rules

## 1. Data Invariants

1. **Ownership Isolation**: Every `Resume`, `ResumeVersion`, `AtsReport`, and `JobAnalysis` document belongs to a single verified Firebase Auth user (`ownerId == request.auth.uid`). No user can read, list, create, update, or delete another user's records.
2. **PII Isolation**: User profile documents at `/users/{userId}` contain private account data (`email`, `displayName`, `targetRole`). Collection listing on `/users` is denied; single-document access requires `request.auth.uid == userId`.
3. **Master Gate Relational Sync**: `/resumes/{resumeId}/versions/{versionId}` operations require the parent `/resumes/{resumeId}` document to exist and belong to `request.auth.uid`.
4. **Immutability & Temporal Integrity**: `id`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must match `request.time`.
5. **Bounded Payloads & Key Strictness**: Every `create` enforces `hasAll` and `hasOnly` to block shadow fields. Every `update` wraps an `isValid*` helper and restricts changed keys with `affectedKeys().hasOnly(...)`. Every string and list enforces explicit `.size()` caps.
6. **ID Poisoning Guard**: All single-document operations (`get`, `create`, `update`, `delete`) validate path variables against `^[a-zA-Z0-9_\-]+$` with length `<= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Malicious Payload | Expected | Blocking Gate |
|---|--------|-------------------|----------|---------------|
| 1 | `/users/{uid}` | Read another user's profile doc | `PERMISSION_DENIED` | `isOwner(userId)` |
| 2 | `/users` | List all user profiles | `PERMISSION_DENIED` | No `allow list` rule |
| 3 | `/users/{uid}` | Create profile with shadow field `isAdmin: true` | `PERMISSION_DENIED` | `data.keys().hasOnly(...)` |
| 4 | `/users/{uid}` | Create profile with unverified email token | `PERMISSION_DENIED` | `isEmailVerified()` |
| 5 | `/resumes/{id}` | Create resume with `ownerId: "victim-uid"` | `PERMISSION_DENIED` | `data.ownerId == request.auth.uid` |
| 6 | `/resumes/{id}` | Create resume with 1.5KB junk `resumeId` | `PERMISSION_DENIED` | `isValidId(resumeId)` |
| 7 | `/resumes/{id}` | Update resume to mutate `ownerId` or `createdAt` | `PERMISSION_DENIED` | `affectedKeys().hasOnly(...)` + equality checks |
| 8 | `/resumes/{id}` | Update resume `title` with integer `12345` | `PERMISSION_DENIED` | `isValidResume(incoming())` |
| 9 | `/resumes` | Unfiltered `list` query without `ownerId == uid` | `PERMISSION_DENIED` | `resource.data.ownerId == request.auth.uid` |
| 10 | `/resumes/{id}` | Inject `experiences` array with 100 items | `PERMISSION_DENIED` | `data.experiences.size() <= 25` |
| 11 | `/resumes/{id}/versions/{vid}` | Create version under another user's `resumeId` | `PERMISSION_DENIED` | Master Gate `get()` parent owner check |
| 12 | `/atsReports/{id}` | Spoof `createdAt` to past client timestamp | `PERMISSION_DENIED` | `incoming().createdAt == request.time` |

## 3. Relationship Map

- `/users/{userId}` — Root private profile keyed by Firebase Auth UID.
- `/resumes/{resumeId}` — Master source of truth for resume ownership (`ownerId`).
- `/resumes/{resumeId}/versions/{versionId}` — Subcollection derived from parent `/resumes/{resumeId}`.
- `/atsReports/{reportId}` — User-scoped diagnostic reports (`ownerId`).
- `/jobAnalyses/{analysisId}` — User-scoped job comparison reports (`ownerId`).
