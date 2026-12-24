# Testing Guide

BugBack includes a Jest + Supertest + `mongodb-memory-server` backend test suite covering unit tests, API integration tests, and anti-cheat checks.

## Running Backend Tests

From the `server/` directory:

```bash
cd server
npm test
```

## Recorded Test Results

### Run 1 — `2026-12-23` (initial run on Windows)
- **Test Suites:** `9 passed, 1 failed, 10 total`
- **Tests:** `58 passed, 6 failed, 64 total`
- **Time:** `65.184 s`

| Suite | Result | Notes |
|---|---|---|
| `tests/unit/astExtractor.test.js` | PASS | Babel parsing, function extraction, line accuracy |
| `tests/unit/mutationService.test.js` | PASS | All 10 bug types, syntax skip-reparse, fallback |
| `tests/unit/gradingService.test.js` | PASS | 70/30 scoring, skip, timeout, `isNeedsViva` |
| `tests/api/auth.test.js` | PASS | Register, login, `/me`, token checks |
| `tests/api/assignment.test.js` | PASS | Create, scoped list, join code, bug-type updates |
| `tests/api/submission.test.js` | PASS | Type/size/syntax checks, `functionCount` |
| `tests/api/challenge.test.js` | PASS | Generation, duplicate guard, override, atomic start |
| `tests/api/attempt.test.js` | PASS | Submit, skip, timeout, unfair report, void |
| `tests/api/report.test.js` | PASS | Summary counts, `needsViva`, voided excluded |
| `tests/antiCheat/antiCheat.test.js` | FAIL *(6/6 setup timeout)* | `MongoMemoryServer: Instance failed to start within 10000ms` (Windows cold start, not a logic failure) |

### Run 2 — `2026-12-24` (final verified run — all green ✅)
- **Test Suites:** `10 passed, 10 total`
- **Tests:** `75 passed, 75 total`
- **Time:** `102.307 s`

| Suite | Result |
|---|---|
| `tests/unit/astExtractor.test.js` | PASS |
| `tests/unit/mutationService.test.js` | PASS |
| `tests/unit/gradingService.test.js` | PASS |
| `tests/api/auth.test.js` | PASS |
| `tests/api/assignment.test.js` | PASS |
| `tests/api/submission.test.js` | PASS |
| `tests/api/challenge.test.js` | PASS |
| `tests/api/attempt.test.js` | PASS |
| `tests/api/report.test.js` | PASS |
| `tests/antiCheat/antiCheat.test.js` | PASS |

### Fixes applied after Run 1
- Updated `server/tests/setup.js` to use `instance: { launchTimeout: 30000 }` and `beforeAll(connectTestDB, 30000)` to eliminate the Windows cold-start timeout.
- Added tests for faculty-forced retakes (`challenge.test.js`), email verification & Google/revocation guards (`auth.test.js`), and JSX/expanded mutation rules (`mutationService.test.js`).
- Added a post-mutation parse-failure guarantee for intentional `syntax` mutations so non-strict duplicate parameters can never slip through un-broken.

## Test Suite Layout

```text
server/tests/
├── setup.js                      # Connects mongodb-memory-server for api & antiCheat suites
├── testUtils.js                  # Shared user, assignment, submission & challenge helpers
├── unit/
│   ├── astExtractor.test.js      # Babel parsing, function extraction, line/column accuracy
│   ├── mutationService.test.js   # All 10 bug types, syntax skip-reparse, fallback handling
│   └── gradingService.test.js    # 70/30 scoring, skip, timeout, isNeedsViva checks
├── api/
│   ├── auth.test.js              # Register, login, /me, invalid/expired tokens
│   ├── assignment.test.js        # Create, list scoping, join code, bug-type updates
│   ├── submission.test.js        # File type/size/syntax checks, functionCount response
│   ├── challenge.test.js         # Generation, duplicate guard, faculty override, atomic start
│   ├── attempt.test.js           # Submit, skip, timeout, unfair report, void
│   └── report.test.js            # Summary counts, needsViva, voided excluded from average
└── antiCheat/
    └── antiCheat.test.js         # Duplicate submit (409), late submit, ownership (403), answer-key leak checks, timer non-reset
```

## Building the Frontend

From the `client/` directory:

```bash
cd client
npm run build
```

## Manual End-to-End Walkthrough

1. Start MongoDB, then run `npm run dev` in `server/` and `client/`.
2. Register a **faculty** account at `/register`.
3. Create an assignment on `/faculty`, select bug types (e.g., `syntax`, `logical`, `unit_boundary`), and copy the join code.
4. Register a **student** account (in an incognito window), paste the join code on `/student`, and upload `samples/studentSubmission.js`.
5. Click **Generate challenge** → verify the timer starts from `03:00` and refreshing does **not** reset it.
6. Select a line and bug type, then submit (or skip / report an unfair bug).
7. Switch back to the faculty account → open **View report** to verify score, planted bug type, line number, needs-viva list, and **Void** action.
