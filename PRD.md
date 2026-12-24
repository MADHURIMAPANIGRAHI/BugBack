# BugBack: Product Requirements Document

**Author:** Madhurima Panigrahi
**Version:** 1.1
**Status:** v1 complete and deployed ([bug-back-swol.vercel.app](https://bug-back-swol.vercel.app/))

## 1. Problem

Students can submit code they cannot fully explain, and holding an oral exam for every student takes too much faculty time. Faculty need a quick way to decide whom to question.

## 2. Solution

A student uploads a JavaScript file. BugBack plants one small bug inside one of its functions. The student has 3 minutes to find the line and name the type of bug. Grading is automatic because the system knows which change it made.

The result is a screening signal for a viva. It is **not** proof of cheating.

## 3. Users

| User | What they do |
|---|---|
| Faculty | Create assignments, share join codes, review results and void unfair attempts |
| Student | Join an assignment, upload code, attempt the challenge and report unfair bugs |

## 4. Goals and non-goals

**Goals**

- Complete the full flow from code upload to faculty report.
- Grade every attempt without an LLM.
- Never execute uploaded code or send the answer key to the client.

**Non-goals for version 1:** ZIP or multi-file projects, TypeScript, team quizzes, running code and AI features.

## 5. User flow

```mermaid
flowchart TD
    A[Faculty creates assignment] --> B[Student joins with code]
    B --> C[Student uploads .js file]
    C --> D[BugBack plants one bug in a function]
    D --> E[Student starts 3-minute challenge]
    E --> F[Submit, skip or time out]
    F --> G[Server grades the attempt]
    G --> H[Faculty report and needs-viva list]
```

## 6. Functional requirements

| ID | Requirement | Acceptance criteria | Priority |
|---|---|---|---|
| F1 | Register and log in with a role | Faculty and student routes are protected | Must |
| F2 | Create and join assignments | A valid code enrolls a student; an invalid code shows an error | Must |
| F3 | Upload one `.js` file, up to 200 KB | Wrong type, size or syntax is rejected with a clear message | Must |
| F4 | Extract functions with `@babel/parser` | A file with no eligible function is rejected | Must |
| F5 | Plant one selected bug category (5 Bug0-inspired + 5 college-level JS bugs) | Exactly one mutation is applied, line numbers stay the same, and non-syntax mutations still parse | Must |
| F5b | Faculty select allowed/preferred bug types | Faculty pick which bug type(s) to assign at assignment level (`syntax` commonly selected) or override per student before generating a challenge | Must |
| F6 | Show only the changed function | The rest of the file is not sent with the challenge | Must |
| F7 | Timed attempt of 180 seconds | The server rejects late and second submissions | Must |
| F8 | Skip a challenge | Scores zero and is shown separately from a wrong answer | Should |
| F9 | Automatic grading | Correct line earns 70 points and correct bug type earns 30 | Must |
| F10 | Faculty report | Shows each student's score and status | Must |
| F11 | Report an unfair bug | Student gives a reason; faculty can void the attempt | Should |
| F12 | Demo sample file | A sample `.js` file in the repository works with the full flow | Should |
| F13 | Remove an `await` as a mutation (`async_await`) | Included in the 10 supported bug types; passes its own unit tests | Should |

### Supported Bug Types (5 Bug0-inspired + 5 College-Level JS Bugs)

Because BugBack parses a single uploaded `.js` file safely without executing it, v1 supports **10 deterministic AST bug types** (inspired by [Bug0's 12 types of bugs](https://bug0.com/knowledge-base/types-of-bugs-in-software-testing) plus classic college-level JavaScript lab bugs):

| # | Bug Type | Key | Group | Mutation Rule | Re-parse Check? |
|---|---|---|---|---|---|
| 1 | **Syntax bug** *(default/popular)* | `syntax` | Bug0 | Remove a single closing `)` or `}` | No (intentionally invalid syntax) |
| 2 | **Logical bug** | `logical` | Bug0 | Swap `&&` ↔ `\|\|` | Yes |
| 3 | **Unit-level / Boundary bug** | `unit_boundary` | Bug0 | Swap `<` ↔ `<=` or `>` ↔ `>=` | Yes |
| 4 | **Functional bug** | `functional` | Bug0 | Flip `true` ↔ `false` or arithmetic `+` ↔ `-` | Yes |
| 5 | **Data / Equality bug** | `data` | Bug0 | Swap `===` ↔ `!==` or `===` ↔ `==` | Yes |
| 6 | **Assignment in condition** | `assignment_in_condition` | College JS | In `if`/`while`, swap `===`/`==` → `=` (simple identifier LHS only) | Yes |
| 7 | **Loop bug** | `loop_bug` | College JS | In `for` loop, swap `i++` ↔ `i--`, `+=` ↔ `-=`, or `i = 0` → `i = 1` | Yes |
| 8 | **Missing return value** | `return_bug` | College JS | Change `return expr;` → `return;` (returns `undefined`) | Yes |
| 9 | **Array index / length bug** | `array_index` | College JS | Swap `arr.length - 1` ↔ `arr.length` or `[0]` ↔ `[1]` | Yes |
| 10 | **Missing `await` bug** | `async_await` | College JS (F13) | Remove `await` inside an `async` function | Yes |

If a student's file does not contain the chosen type, the server returns a clear `NO_ELIGIBLE_MUTATION` error (or falls back to another allowed type when `allowFallback` is enabled).

**Out of scope for v1 (documented honestly):** UI/visual, performance, security (beyond basic equality coercion), compatibility, integration, usability, and regression bugs — these require a running browser/app, profiling, multiple modules, or git history.

### Result rules

- **Needs viva:** wrong line, skipped or timed out.
- **Not attempted:** listed separately.
- **Voided:** excluded from scores and the needs-viva list.

## 7. Architecture

**Stack:** React, Node.js, Express and MongoDB. Zod validates requests, JWT handles login and bcrypt hashes passwords.

```text
client/src/{features,components,api}
server/src/{routes,controllers,services,models,validators,middleware}
samples/
```

### Data model

| Collection | Main fields |
|---|---|
| users | name, email, passwordHash, googleId, role, emailVerified, tokenVersion, verificationTokenHash, verificationExpiresAt |
| assignments | facultyId, title, joinCode, allowedBugTypes, studentIds |
| submissions | assignmentId, studentId, fileName, source |
| challenges | submissionId, mutatedFunction, answerLine, answerType, requestedType, usedFallback, startedAt, expiresAt |
| attempts | challengeId, chosenLine, chosenType, status, score, submittedAt, unfairReason |

### API

| Endpoint | Purpose | Access |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | Accounts & email verification gate | Public (rate-limited) |
| `GET /auth/verify-email`, `POST /auth/resend-verification` | Single-use SHA-256 email verification link | Public (rate-limited) |
| `POST /auth/google` | Verified Google Sign-In (`google-auth-library`) | Public (rate-limited) |
| `POST /submissions/:id/retake` | Reset challenge (optional forced bug type) | Faculty (Owner) |
| `POST /assignments` | Create an assignment (with `allowedBugTypes`) | Faculty |
| `PATCH /assignments/:id/bug-types` | Update allowed bug types for an assignment | Faculty (Owner) |
| `POST /assignments/join` | Join by code | Student |
| `POST /assignments/:id/submissions` | Upload `.js` / `.jsx` code (file or pasted) | Student |
| `POST /submissions/:id/challenges` | Generate a challenge (accepts optional `preferredType` override by faculty or uses assignment config) | Owner / Faculty |
| `POST /challenges/:id/start` | Start the timer and return the changed function | Owner |
| `POST /challenges/:id/attempts` | Submit or skip | Owner |
| `POST /attempts/:id/report` | Report an unfair bug | Owner |
| `PATCH /attempts/:id/void` | Void an attempt | Faculty |
| `GET /assignments/:id/report` | View results | Faculty |

## 8. Security and error handling

- Uploaded code is only parsed, never run.
- Every ID is checked for ownership.
- Answer fields are never included in student responses.
- Calling start again does not reset the timer.
- Email/password accounts require single-use SHA-256-hashed verification links (Gmail SMTP, 1h expiry); unverified users are blocked on the server (`403 EMAIL_NOT_VERIFIED`).
- Google Sign-In verifies ID tokens + `audience` server-side with `google-auth-library`, handles pre-account-takeover cleanup (removes unverified password, bumps `tokenVersion`), and defaults new Google users to `'student'`.
- One Express error handler returns `{ code, message, details }`.

## 9. Testing

- **Unit tests:** mutations, function extraction and scoring.
- **API tests (Jest and Supertest):** login, role checks and upload errors.
- **Cheating tests:** second submission, late answer, another student's ID and answer-key leak.
- **Manual test:** one complete faculty and student run.

## 10. Known limitations

- A student can compare the changed function with their original file.
- A planted bug may not change the program's behaviour.
- Uploading a file does not prove the student wrote it.
- Anyone can register as faculty in this demo version.

## 11. Future scope

- Team projects with per-member quizzes using `git blame`.
- Call-graph impact questions.
- Test-verified bugs inside an isolated sandbox.
- Retests and progress by concept.
- Optional AI explanations and viva mode.
