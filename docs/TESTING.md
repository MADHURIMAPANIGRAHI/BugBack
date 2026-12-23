# Testing Guide

BugBack includes a Jest + Supertest + `mongodb-memory-server` backend test suite covering unit tests, API integration tests, and anti-cheat checks.

## Running Backend Tests

From the `server/` directory:

```bash
cd server
npm test
```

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
