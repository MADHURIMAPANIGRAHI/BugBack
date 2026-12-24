<div align="center">

# BugBack

**A spot check for your own code.**

BugBack plants one small bug in a student's JavaScript function and gives them 3 minutes to find it.
Grading is automatic, and faculty see who may need a viva.

![MongoDB](https://img.shields.io/badge/MongoDB-database-47A248?logo=mongodb&logoColor=white)
![Express](https://img.shields.io/badge/Express-API-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-frontend-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-backend-5FA04E?logo=nodedotjs&logoColor=white)

**Live Demo:** [bug-back-swol.vercel.app](https://bug-back-swol.vercel.app/)

> **Try it quickly:** Open registration is enabled in this demo — sign up as **Faculty** (create an assignment and copy its join code) and as **Student** (in a second browser/incognito tab), then upload or paste [`samples/studentSubmission.js`](samples/studentSubmission.js).
>
> <!-- Optional: if you create dedicated demo accounts on the live DB, replace the note above with:
> - **Faculty demo:** `faculty@example.com` / `<password>`
> - **Student demo:** `student@example.com` / `<password>`
> - **Join code:** `<CODE>`
> -->

<img src="docs/screenshots/hero.png" width="900" alt="BugBack landing page" />

<sub>Built by <b>Madhurima Panigrahi</b></sub>

</div>

---

> **The 30-second version**
>
> - **What it is:** a MERN app that tests whether students understand the code they upload.
> - **The interesting part:** the system creates the bug, so it already knows the answer. No LLM grades anything.
> - **Engineering:** AST parsing with Babel, server-side timing, role and ownership checks. Uploaded code is never run.

## Contents

[Take a look](#take-a-look) · [The problem](#the-problem) · [What it does](#what-bugback-does) ·
[Features](#features) · [How it works](#how-it-works) · [Layout](#repository-layout) ·
[Tech stack](#tech-stack-and-why) · [Safety](#safety-fairness-and-privacy) ·
[Run it locally](#run-it-locally) · [Testing](#testing) ·
[AI experience](#ai-development-experience-code0) · [Limitations](#limitations-and-roadmap)

---

## Take a look

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/login.png" alt="Login screen" /><br /><sub><b>Authentication.</b> Role-based sign in and registration.</sub></td>
    <td width="50%"><img src="docs/screenshots/faculty-dashboard.png" alt="Faculty dashboard" /><br /><sub><b>Faculty dashboard.</b> Manage assignments, join codes, and bug types.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/student-dashboard.png" alt="Student dashboard" /><br /><sub><b>Student workspace.</b> Upload a <code>.js</code> file or paste code directly.</sub></td>
    <td width="50%"><img src="docs/screenshots/challenge.png" alt="Timed challenge" /><br /><sub><b>Timed challenge.</b> Find the planted bug before time runs out.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/report.png" alt="Faculty report" /><br /><sub><b>Faculty report.</b> Expandable student rows with scores, planted bug details, needs-viva filter, and retake controls.</sub></td>
  </tr>
</table>

---

## The problem

Students can submit code they cannot fully explain. A viva can reveal this, but faculty rarely have time to question everyone.

| Existing option | Limitation |
|---|---|
| Oral viva | Takes a lot of faculty time |
| Plagiarism checker | Compares code, but does not test understanding |
| Coding tests | Use new puzzles, not the student's own code |

---

## What BugBack does

1. **Faculty create an assignment** and share a join code.
2. **The student uploads** one `.js` file.
3. **BugBack plants a bug** inside one function.
4. **The student has 3 minutes** to pick the line and the bug type.
5. **Faculty see the results** and who needs a viva.

---

## Features

| Feature | What it does | Status |
|---|---|---|
| Accounts and roles | Email/password with Gmail SMTP verification links + Continue with Google (`google-auth-library`), separate faculty and student roles | Done |
| Join codes | Students join an assignment | Done |
| Safe upload | One `.js` or `.jsx` file (or pasted code) with type, size, and syntax checks | Done |
| Bug planting | Randomly plants bugs across 10 categories (5 [Bug0](https://bug0.com/knowledge-base/types-of-bugs-in-software-testing) code-level + 5 college-level JS & JSX rules) | Done |
| Faculty bug-type selector | Faculty choose allowed/preferred bug types per assignment or student (with syntax bugs highlighted as the popular default) | Done |
| Timed attempt | 3 minutes, one submission, checked on the server | Done |
| Automatic grading | 70 points for the line, 30 for the bug type | Done |
| Faculty report | Scores and a needs-viva list | Done |
| Fairness controls | Skip, report an unfair bug, void an attempt | Done |

---

## How it works

```mermaid
flowchart LR
    S([Student]) -->|.js file| UI[React client]
    F([Faculty]) --> UI
    UI -->|REST| API[Express API]
    API --> M[Mutation service: Babel]
    API --> G[Grading service]
    API <--> DB[(MongoDB)]
```

| The student sees | The server keeps |
|---|---|
| The changed function | The answer line and bug type |
| A countdown | The real expiry time |
| Their score | Ownership and role checks |

Details: [product requirements](PRD.md) · [API reference](docs/API.md) · [data model](docs/DATA_MODEL.md) · [design decisions](docs/DECISIONS.md)

---

## Repository layout

```text
BugBack/
├── client/                     # React + Vite + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── api/                # API client & friendly error mapping
│   │   ├── assets/             # Visual artwork
│   │   ├── components/         # Navbar, Timer, BugTypeInfo, GoogleSignInButton, cursor, 3D & UI helpers
│   │   ├── constants/          # Shared bug-type metadata (Bug0 + College JS)
│   │   ├── context/            # AuthContext (JWT + Google session)
│   │   ├── features/
│   │   │   ├── landing/        # LandingPage
│   │   │   ├── auth/           # LoginPage, RegisterPage, VerifyEmailPage
│   │   │   ├── faculty/        # FacultyDashboard, ReportPage
│   │   │   ├── student/        # StudentDashboard, UploadCode (file + paste)
│   │   │   └── challenge/      # Timed ChallengePage
│   │   ├── hooks/              # useInView, useScrollReveal
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   └── vercel.json             # SPA route rewrites
├── server/                     # Node.js + Express + MongoDB backend
│   ├── api/index.js            # Vercel serverless entry (cached DB connection)
│   ├── src/
│   │   ├── config/             # env.js, db.js
│   │   ├── constants/          # bugTypes.js
│   │   ├── controllers/        # auth, assignment, submission, challenge, attempt, report
│   │   ├── middleware/         # auth, upload (multer), validate (zod), error handlers
│   │   ├── models/             # User, Assignment, Submission, Challenge, Attempt
│   │   ├── routes/             # Express route modules
│   │   ├── scripts/            # One-time migration (verifyExistingUsers.js)
│   │   ├── services/           # astExtractor, mutationService, gradingService, emailService
│   │   ├── utils/              # AppError, asyncHandler, joinCode
│   │   ├── validators/         # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── unit/               # AST extractor, mutation, grading tests
│   │   ├── api/                # Auth, assignment, submission, challenge, attempt, report tests
│   │   ├── antiCheat/          # Timer, ownership, duplicate submit, answer-leak tests
│   │   ├── setup.js
│   │   └── testUtils.js
│   └── vercel.json
├── samples/                    # Sample JS submission covering all 10 bug types
├── docs/
│   ├── API.md                  # REST API reference
│   ├── DATA_MODEL.md           # MongoDB ER diagram, indexes & storage notes
│   ├── TESTING.md              # Test suite & walkthrough guide
│   ├── DECISIONS.md            # Engineering trade-offs
│   └── screenshots/            # App & Code0 screenshots
├── PRD.md                      # Product requirements
└── README.md
```

---

## Tech stack and why

| Layer | Choice | Why |
|---|---|---|
| Frontend | React.js, Tailwind CSS v4 | Reusable glassmorphic UI components for student and faculty screens |
| Backend | Node.js, Express.js | One language across the app |
| Database | MongoDB | Flexible documents for submissions and challenges |
| Parsing | `@babel/parser` | Finds functions and operators reliably |
| Validation | Zod | Checks every request |
| Auth | JWT, bcrypt, `google-auth-library`, `@react-oauth/google`, `nodemailer` | Sessions, password hashing, verified Google Sign-In, Gmail verification emails |
| Testing | Jest, Supertest | Unit and API tests |

---

## Safety, fairness and privacy

- Uploaded code is parsed, never executed.
- Answers are never sent to the student's browser.
- Every ID is checked for ownership.
- A result is a signal for a viva, **not** proof of cheating.

---

## Run it locally

You need Node.js (current LTS), npm and MongoDB (local or Atlas).

```bash
git clone https://github.com/MADHURIMAPANIGRAHI/BugBack.git
cd BugBack
cd server && npm install && cp .env.example .env
npm run dev
```

In a second terminal, from the repository root:

```bash
cd client && npm install && npm run dev
```

Open the address printed by the client.

| Variable | Where | Purpose |
|---|---|---|
| `PORT` | `server/.env` | API port (defaults to `5000`) |
| `MONGODB_URI` | `server/.env` | MongoDB connection string |
| `JWT_SECRET` | `server/.env` | Signs login tokens (required in production) |
| `CLIENT_ORIGIN` | `server/.env` | Allowed frontend origin (e.g. `http://localhost:5173`) |
| `VITE_API_URL` | `client/.env` | Optional locally (defaults to `/api` via Vite proxy to `http://127.0.0.1:5000`); required in production (e.g. `https://<api-url>/api`) |
| `GOOGLE_CLIENT_ID` | `server/.env` | Google OAuth 2.0 Web Client ID for verifying ID tokens server-side |
| `VITE_GOOGLE_CLIENT_ID` | `client/.env` | Same Google Client ID (set as **Config** on Vercel, enables Continue with Google button) |
| `GMAIL_USER` | `server/.env` | Gmail address sending verification links |
| `GMAIL_APP_PASSWORD` | `server/.env` | 16-character Google App Password for SMTP |
| `EMAIL_FROM` | `server/.env` | Display sender header (e.g. `"BugBack <you@gmail.com>"`) |

---

## Testing

```bash
cd server && npm test
```

The backend suite contains **10 Jest test suites** (unit, API integration, and anti-cheat tests using `Supertest` and `mongodb-memory-server`):
- **Latest verified run (`2026-12-24`):** **`10/10 suites passed · 75/75 tests passed`** (`102.307 s`).
- Covers AST extraction, all 10 JS/JSX mutation categories + fallback/randomness, 70/30 grading, auth + email verification + session revocation, uploads, multi-question challenges, targeted retakes, faculty report, and all anti-cheat checks.

Full layout and manual walkthrough: [docs/TESTING.md](docs/TESTING.md).

---

## AI development experience (Code0)

I used **Code0** as a coding collaborator to speed up repetitive scaffolding and test drafting while reviewing every generated file against `PRD.md` and `docs/API.md` before merging to `main`. It was genuinely helpful for getting momentum on structured files, and the biggest lesson was never to merge AI-generated tests or branch changes without inspecting the imports, return shapes, and edge-case assertions yourself.

<p align="center">
  <img src="docs/screenshots/code0.png" width="820" alt="Code0 workspace session" /><br />
  <sub><b>Code0 session.</b> Planning and reviewing backend test suites and sample fixtures during development.</sub>
</p>

| # | Task | How Code0 helped | What I verified | Outcome |
|---|---|---|---|---|
| 1 | Backend unit tests (`astExtractor`, `mutationService`, `gradingService`) | Drafted all 3 Jest test suites quickly | Checked import paths, Babel return shapes, and PRD grading rules | Caught `../src` vs `../../src` paths, a `result.ast` mismatch, missing `allowFallback: false`, and an incorrect `status` assertion — fixed before committing |
| 2 | Sample JS fixture (`samples/studentSubmission.js`) | Generated clean functions covering all 10 supported bug types | Confirmed each function contained eligible AST nodes for our mutation rules | Kept as the shared manual-testing and demo submission file |
| 3 | Faculty report API (`server/src/controllers/reportController.js`) | Implemented the batched MongoDB aggregation endpoint returning summary stats, `needsViva`, `notAttempted`, and `voided` lists | Reviewed ownership checks, N+1 query batching (`$in` + `Map`), and verified `voided` attempts are excluded from `averageScore` | Merged cleanly into `main` and wired into `assignmentRoutes.js` and `ReportPage.jsx` |
| 4 | Test reliability & edge-case checks | Helped scaffold the `api/` and `antiCheat/` suite structure | Ran `npm test` locally and inspected cold-start behavior on Windows | Identified the `mongodb-memory-server` 10s cold-start timeout and bumped `launchTimeout` to 30s |

---

## Limitations and roadmap

- A student can compare the changed function with their original file.
- A planted bug may not change the program's behaviour.
- Single-file static AST can only plant code-level categories (the 10 supported Bug0 + college-level JS types). UI/visual, performance, security (beyond `===`→`==`), compatibility, integration, usability, and regression bugs from Bug0's 12 categories require a running app, multi-file context, or git history and are out of scope for v1.
- Uploading a file does not prove who wrote it.
- Anyone can register as faculty in this demo version.

**Next:** team quizzes using `git blame`, test-verified bugs in a sandbox, retests and progress tracking.
