# BugBack API Reference

Base URL (local dev): `http://localhost:5000/api` (proxied from Vite client via `/api`).

All protected routes require:

```http
Authorization: Bearer <jwt_token>
```

Errors follow a consistent JSON shape:

```json
{
  "code": "ERROR_CODE",
  "message": "Human-readable description",
  "details": null
}
```

---

## Health

### `GET /api/health`
Public health check.

**Response `200`:**
```json
{ "status": "ok" }
```

---

## Auth

Rate-limited via `express-rate-limit` (`30 / 15 min` on `/register`, `/login`, `/google`; `5 / 15 min` on `/resend-verification`).

### `POST /api/auth/register`
Creates an unverified `student` or `faculty` account, stores a SHA-256 hash of a random 32-byte single-use token (1-hour expiry), and sends a verification email via Gmail SMTP. **No session token is issued until verified.**

**Body:**
```json
{
  "name": "Madhurima Panigrahi",
  "email": "madhurima@college.edu",
  "password": "Password@123",
  "role": "student"
}
```
- `password`: 8–72 chars, uppercase, lowercase, number, special character, no spaces.
- `role`: `"student"` or `"faculty"`.

**Response `201`:**
```json
{
  "requiresVerification": true,
  "message": "Account created! Please check your email and click the verification link before signing in.",
  "user": { "id": "...", "name": "...", "email": "...", "role": "student", "emailVerified": false }
}
```
**Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`, `429 TOO_MANY_REQUESTS`

### `POST /api/auth/login`
Authenticates an existing verified user with email and password, returning a signed JWT (including `tv: tokenVersion`).

**Body:** `{ email, password }`  
**Response `200`:** `{ token, user: { id, name, email, role, emailVerified: true } }`  
**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 EMAIL_NOT_VERIFIED`, `429 TOO_MANY_REQUESTS`

### `GET /api/auth/verify-email?token=<rawToken>`
Hashes the incoming token with SHA-256, checks expiry, marks `emailVerified: true`, and atomically removes the token so it works **only once**.

**Response `200`:** `{ verified: true, message: "Email verified! You can now sign in to BugBack." }`  
**Errors:** `400 INVALID_VERIFICATION_TOKEN`

### `POST /api/auth/resend-verification`
Issues a fresh 1-hour verification token if an unverified password account exists. Always returns a generic `200` response to prevent email enumeration.

**Body:** `{ email }`  
**Response `200`:** `{ message: "If an unverified account exists for that email, a new verification link has been sent." }`  
**Errors:** `400 VALIDATION_ERROR`, `429 TOO_MANY_REQUESTS`

### `POST /api/auth/google`
Verifies a Google Identity Services ID token on the server with `google-auth-library` (including `audience: GOOGLE_CLIENT_ID` and `email_verified === true`). Never trusts email/name sent directly by the frontend.
- Matches by `googleId` (`sub`) first; enforces **one email, one account**.
- If an **unverified** password account exists for that email, removes `passwordHash`, clears pending verification tokens, increments `tokenVersion` (revoking old sessions), links `googleId`, sets `emailVerified: true`, and resets role to `'student'`.
- New Google accounts default to `'student'` (Google proves identity, not faculty status).

**Body:** `{ credential: "<google_id_token>" }`  
**Response `200`:** `{ token, user: { id, name, email, role, emailVerified: true } }`  
**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_GOOGLE_TOKEN`, `401 GOOGLE_EMAIL_NOT_VERIFIED`, `503 GOOGLE_AUTH_UNAVAILABLE`, `429 TOO_MANY_REQUESTS`

### `GET /api/auth/me`
Returns the authenticated, verified user profile.

**Response `200`:** `{ user: { id, name, email, role, emailVerified: true } }`  
**Errors:** `401 UNAUTHORIZED`, `401 INVALID_TOKEN`, `401 SESSION_REVOKED`, `403 EMAIL_NOT_VERIFIED`

---

## Assignments

### `POST /api/assignments` *(faculty only)*
Creates an assignment and generates a unique 8-character `joinCode`.

**Body:**
```json
{
  "title": "DSA Lab 3",
  "description": "Arrays and loops",
  "allowedBugTypes": ["syntax", "logical", "loop_bug"],
  "allowFallback": true,
  "questionCount": 3
}
```
- `questionCount`: optional integer `1–10` (defaults to `1`).

**Response `201`:** `{ assignment: { id, facultyId, title, description, joinCode, allowedBugTypes, allowFallback, questionCount, studentCount, createdAt } }`

### `GET /api/assignments`
- **Faculty:** lists assignments they created (includes `joinCode`, `allowedBugTypes`, `allowFallback`, `studentCount`).
- **Student:** lists assignments they joined (omits `joinCode`, `allowedBugTypes`, `allowFallback`, `studentCount`).

**Response `200`:** `{ assignments: [...] }`

### `PATCH /api/assignments/:id/bug-types` *(faculty owner only)*
Updates `allowedBugTypes`, and optionally `allowFallback` or `questionCount` (`1–10`).

**Body:** `{ allowedBugTypes: [...], allowFallback?: boolean, questionCount?: number }`  
**Response `200`:** `{ assignment }`  
**Errors:** `403 FORBIDDEN`, `404 NOT_FOUND`

### `POST /api/assignments/join` *(student only)*
Joins an assignment using its `joinCode` (`$addToSet` prevents duplicates).

**Body:** `{ joinCode: "AB12CD34" }`  
**Response `200`:** `{ assignment: { id, title, description, createdAt } }`  
**Errors:** `404 INVALID_JOIN_CODE`

---

## Submissions

### `POST /api/assignments/:id/submissions` *(enrolled student only)*
Uploads a single `.js` or `.jsx` file via `multipart/form-data` under field name `file` (max 200 KB, stored in memory, never executed). Validates UTF-8 content, Babel JS/JSX syntax, and at least one block-bodied function.

**Response `201`:**
```json
{
  "submission": {
    "id": "...",
    "assignmentId": "...",
    "fileName": "solution.js",
    "functionCount": 3,
    "createdAt": "..."
  }
}
```
**Errors:** `400 FILE_REQUIRED`, `400 INVALID_FILE_TYPE`, `400 FILE_TOO_LARGE`, `400 SYNTAX_ERROR`, `400 NO_ELIGIBLE_FUNCTION`, `403 FORBIDDEN`

### `GET /api/assignments/:id/submissions/me` *(enrolled student only)*
Lists the student's own submissions for an assignment along with challenge & attempt metadata (never includes `answerLine` or `answerType`).

**Response `200`:**
```json
{
  "submissions": [
    {
      "id": "...",
      "fileName": "solution.js",
      "createdAt": "...",
      "challengeId": "...",
      "challengeStarted": false,
      "expiresAt": null,
      "attempt": null
    }
  ]
}
```

---

## Challenges

### `POST /api/submissions/:id/challenges` *(student owner or faculty owner)*
Generates up to `assignment.questionCount` (`1–10`) unique AST-mutated challenges for a submission (shuffled randomly across allowed bug types). If challenges already exist, returns the existing ones without re-rolling.

- **Faculty owner only:** may pass `{ preferredType: "<bug_type_key>" }` to target a specific bug type.
- If faculty previously granted a retake with a forced bug type (`forcedBugType`), it is honored strictly with `allowFallback: false`.
- **Student response** never includes `answerLine`, `answerType`, `requestedType`, `usedFallback`, or `forcedBugType`.

**Response `201` (or `200` if existing):** `{ challenge: { id, submissionId, assignmentId, questionIndex, totalQuestions, functionName, startLine, endLine, startedAt, expiresAt }, challenges: [...] }`  
**Errors:** `400 NO_ELIGIBLE_MUTATION`, `403 FORBIDDEN`, `404 NOT_FOUND`

### `POST /api/submissions/:id/retake` *(faculty owner only)*
Clears existing challenges and attempts for a student's submission so they can start a fresh timed attempt without re-uploading. Optionally forces a specific bug type only for the retake (stored server-side as `forcedBugType` with `select: false`).

**Body (optional):** `{ preferredType?: "<bug_type_key>" }`  
**Response `200`:** `{ ok: true, submissionId, clearedChallenges, forcedBugType }`  
**Errors:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND`

### `POST /api/challenges/:id/start` *(student owner only)*
Atomically starts the 180-second timer (`startedAt` + `expiresAt`) using conditional `findOneAndUpdate`. Calling again never resets or extends `expiresAt`. Also returns `siblings` progress metadata for multi-question challenges (zero answer keys).

**Response `200`:**
```json
{
  "challenge": {
    "id": "...",
    "submissionId": "...",
    "questionIndex": 1,
    "totalQuestions": 3,
    "functionName": "sumScores",
    "mutatedFunction": "...",
    "startLine": 12,
    "endLine": 25,
    "startedAt": "...",
    "expiresAt": "...",
    "durationSeconds": 180,
    "serverNow": "..."
  },
  "attempt": null,
  "siblings": [{ "id": "...", "questionIndex": 1, "totalQuestions": 3, "started": true, "status": null, "score": null }]
}
```

---

## Attempts & Fairness Controls

### `POST /api/challenges/:id/attempts` *(student owner only)*
Grades and locks a single attempt per challenge (enforced by a unique DB index on `challengeId`).

**Body (answer):** `{ skip: false, chosenLine: 19, chosenType: "unit_boundary" }`  
**Body (skip):** `{ skip: true }`

**Scoring:**
- Line match: **70 points**
- Bug type match: **30 points**
- Skip or timeout: **0 points**

**Response `201`:**
```json
{
  "attempt": {
    "id": "...",
    "challengeId": "...",
    "chosenLine": 19,
    "chosenType": "unit_boundary",
    "status": "correct",
    "score": 100,
    "lineCorrect": true,
    "typeCorrect": true,
    "submittedAt": "..."
  }
}
```
**Errors:** `400 CHALLENGE_NOT_STARTED`, `400 TIME_EXPIRED` (also persists `timed_out` with score `0`), `409 ALREADY_SUBMITTED`

### `POST /api/attempts/:id/report` *(student owner only)*
Flags an attempt as unfair or ambiguous for faculty review.

**Body:** `{ reason: "Short explanation (5–500 chars)" }`  
**Response `200`:** `{ attempt: { id, status, unfairReason, reportedAt } }`  
**Errors:** `400 ALREADY_VOIDED`, `403 FORBIDDEN`

### `PATCH /api/attempts/:id/void` *(faculty owner only)*
Marks an attempt as `voided`, excluding it from `averageScore` and `needsViva`.

**Response `200`:** `{ attempt: { id, status, voidedAt, voidedBy } }`

---

## Faculty Report

### `GET /api/assignments/:id/report` *(faculty owner only)*
Returns assignment summary metrics, student rows (with planted `bugType`, `answerLine`, `requestedType`, `usedFallback`), `needsViva`, `notAttempted`, and `voided` lists. Queries are batched (`$in` + `Map`).

**Response `200`:**
```json
{
  "assignment": { "id": "...", "title": "...", "joinCode": "...", "allowedBugTypes": [...], "allowFallback": true },
  "summary": {
    "totalStudents": 12,
    "attemptedCount": 10,
    "needsVivaCount": 3,
    "notAttemptedCount": 1,
    "voidedCount": 1,
    "averageScore": 73.0
  },
  "rows": [...],
  "needsViva": [...],
  "notAttempted": [...],
  "voided": [...]
}
```
