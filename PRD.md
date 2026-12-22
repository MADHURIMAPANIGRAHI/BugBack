# BugBack: Product Requirements Document

**Author:** Madhurima Panigrahi
**Version:** 1.1
**Status:** In development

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
| F5 | Swap `<` and `<=`, or `&&` and `\|\|` | Exactly one operator changes, line numbers stay the same and the code still parses | Must |
| F6 | Show only the changed function | The rest of the file is not sent with the challenge | Must |
| F7 | Timed attempt of 180 seconds | The server rejects late and second submissions | Must |
| F8 | Skip a challenge | Scores zero and is shown separately from a wrong answer | Should |
| F9 | Automatic grading | Correct line earns 70 points and correct bug type earns 30 | Must |
| F10 | Faculty report | Shows each student's score and status | Must |
| F11 | Report an unfair bug | Student gives a reason; faculty can void the attempt | Should |
| F12 | Demo sample file | A sample `.js` file in the repository works with the full flow | Should |
| F13 | Remove an `await` as a third mutation | Passes its own unit tests | Could |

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
| users | name, email, passwordHash, role |
| assignments | facultyId, title, joinCode, studentIds |
| submissions | assignmentId, studentId, fileName, source |
| challenges | submissionId, mutatedFunction, answerLine, answerType, startedAt, expiresAt |
| attempts | challengeId, chosenLine, chosenType, status, score, submittedAt, unfairReason |

### API

| Endpoint | Purpose | Access |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | Accounts | Public |
| `POST /assignments` | Create an assignment | Faculty |
| `POST /assignments/join` | Join by code | Student |
| `POST /assignments/:id/submissions` | Upload code | Student |
| `POST /submissions/:id/challenges` | Generate a challenge | Owner |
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
