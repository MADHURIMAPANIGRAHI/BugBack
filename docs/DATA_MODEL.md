# Data Model & Storage

BugBack uses **MongoDB** (Atlas in production, `mongodb-memory-server` in automated tests) with **Mongoose 8**. All models live in `server/src/models/`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ ASSIGNMENT : creates
    USER ||--o{ SUBMISSION : uploads
    ASSIGNMENT ||--o{ SUBMISSION : receives
    SUBMISSION ||--o{ CHALLENGE : generates
    CHALLENGE ||--o| ATTEMPT : records

    USER {
        ObjectId _id
        string name
        string email UK
        string passwordHash "select: false (null for Google-only)"
        string googleId UK "sparse unique (Google sub)"
        string role "faculty | student"
        boolean emailVerified
        number tokenVersion "session revocation"
        string verificationTokenHash "select: false (SHA-256)"
        date verificationExpiresAt "select: false (1h TTL)"
        date createdAt
    }

    ASSIGNMENT {
        ObjectId _id
        ObjectId facultyId FK
        string title
        string description
        string joinCode UK
        string[] allowedBugTypes
        boolean allowFallback
        number questionCount "1..10"
        ObjectId[] studentIds
        date createdAt
    }

    SUBMISSION {
        ObjectId _id
        ObjectId assignmentId FK
        ObjectId studentId FK
        string fileName
        string source "<= 200 KB JS text"
        string forcedBugType "select: false"
        date createdAt
    }

    CHALLENGE {
        ObjectId _id
        ObjectId submissionId FK
        ObjectId assignmentId FK
        ObjectId studentId FK
        number questionIndex "1..10"
        number totalQuestions "1..10"
        string functionName
        string mutatedFunction
        number startLine
        number endLine
        number answerLine "select: false"
        string answerType "select: false"
        string requestedType
        boolean usedFallback
        date startedAt
        date expiresAt
    }

    ATTEMPT {
        ObjectId _id
        ObjectId challengeId UK
        ObjectId assignmentId FK
        ObjectId studentId FK
        number chosenLine
        string chosenType
        string status "correct|wrong|skipped|timed_out|voided"
        number score "0..100"
        date submittedAt
        string unfairReason
        date reportedAt
        date voidedAt
        ObjectId voidedBy FK
    }
```

## Collections & Indexes

| Collection | Key Indexes | Why |
|---|---|---|
| `users` | `email` (`unique`), `googleId` (`unique`, `sparse`) | Fast login lookup; blocks duplicate accounts; maps one Google ID to one user |
| `assignments` | `facultyId`, `studentIds` (multikey), `joinCode` (`unique`) | Fast role-scoped listing and collision-free class join codes |
| `submissions` | `{ assignmentId: 1, studentId: 1 }` | Fast lookup of a student's uploads per assignment |
| `challenges` | `{ submissionId: 1, questionIndex: 1 }` (`unique`) | Supports multi-question (`1–10`) challenges without duplicate indices |
| `attempts` | `challengeId` (`unique`), `assignmentId`, `studentId` | Enforces at most 1 attempt per challenge atomically at the DB layer |

## Security & Privacy Notes
- Sensitive fields use `select: false` so normal queries never expose them:
  - `User.passwordHash`, `User.verificationTokenHash`, `User.verificationExpiresAt` (raw verification tokens are never stored — only SHA-256 hashes).
  - `Submission.forcedBugType` (loaded only in `generateChallenge`).
  - `Challenge.answerLine` & `Challenge.answerType` (loaded only in `submitAttempt` and `getAssignmentReport`).
- Uploaded `.js` source text is stored directly in MongoDB (capped at **200 KB**, well below MongoDB's 16 MB document limit) so the backend stays stateless and never writes untrusted code to disk.
- Cancelled attempts keep `status: 'voided'` for auditability rather than being deleted, and are excluded from `averageScore` and `needsViva`.

## Communication Model (No Event Broker)
BugBack uses a synchronous **REST API** (`client` ↔ `server` ↔ `MongoDB`). It intentionally does not use Kafka, RabbitMQ, or WebSockets in v1 because all core workflows (upload, AST mutation, grading, report generation) complete within milliseconds in a single request-response cycle.

## Sample Fixture / Test Data
Instead of a separate DB seed script, BugBack ships [`samples/studentSubmission.js`](../samples/studentSubmission.js) covering all **10 supported bug types** (`syntax`, `logical`, `unit_boundary`, `functional`, `data`, `assignment_in_condition`, `loop_bug`, `return_bug`, `array_index`, `async_await`). Open registration lets anyone create faculty and student accounts in seconds to try the full workflow locally or on the live app.
