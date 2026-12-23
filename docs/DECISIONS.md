# Design Decisions

This document records the key engineering trade-offs made in BugBack v1.

## 1. AST Offset Slicing Instead of Code Regeneration
- **Decision:** Parse code with `@babel/parser`, locate the target node's byte/character offsets (`node.start`, `node.end`), and splice the mutation directly into the original source string.
- **Why:** Regenerating code with `@babel/generator` reformats whitespace, comments, and line breaks — breaking original line numbers. Offset slicing keeps line numbers identical to what the student wrote.

## 2. Uploaded Code Is Never Executed
- **Decision:** Validate and mutate files purely through static AST parsing (`multer.memoryStorage()` + `@babel/parser` + `@babel/traverse`).
- **Why:** Executing untrusted student code requires heavy sandboxing (containers/microVMs). Static AST parsing eliminates arbitrary code execution risk in v1 while remaining fast and deterministic.

## 3. Hiding Answer Keys at the Schema Layer (`select: false`)
- **Decision:** Mark `answerLine` and `answerType` as `select: false` on the Mongoose `Challenge` schema.
- **Why:** Prevents accidental leakage in any student-facing query. Only `submitAttempt` (for server-side grading) and `getAssignmentReport` (for faculty owners) opt in with `.select('+answerLine +answerType')`.

## 4. Atomic Server-Side Timer & Unique Attempt Index
- **Decision:** Start challenges via conditional `Challenge.findOneAndUpdate({ _id, startedAt: null }, { $set: { startedAt, expiresAt } })`, and enforce a unique index on `Attempt.challengeId`.
- **Why:** Prevents race conditions from resetting the 180-second timer or recording duplicate submissions. The client clock syncs with `serverNow` for display only; the server always checks `submittedAt > expiresAt`.

## 5. 10 Deterministic Bug Types (Bug0 + College JS)
- **Decision:** Support 5 code-level categories inspired by Bug0 (`syntax`, `logical`, `unit_boundary`, `functional`, `data`) plus 5 classic college-level JS lab bugs (`assignment_in_condition`, `loop_bug`, `return_bug`, `array_index`, `async_await`).
- **Exception:** `syntax` intentionally removes one closing `)` or `}` and skips the post-mutation re-parse check.
- **Out of scope for v1:** UI/visual, performance, security (beyond `===`→`==`), compatibility, integration, usability, and regression bugs require runtime execution, multi-file context, or git history.

## 6. Screening Signal, Not Proof of Cheating
- **Decision:** Include **Skip**, **Report unfair bug**, and **Void attempt** controls, and exclude `voided` attempts from class averages and `needsViva`.
- **Why:** A low score or timeout can happen for honest reasons (nerves, unclear mutation, browser issues). BugBack helps faculty prioritize oral vivas fairly.

## 7. Batched Queries on Listing & Report Endpoints
- **Decision:** Use `$in` queries and in-memory `Map` lookups in `listMySubmissions` and `getAssignmentReport`.
- **Why:** Avoids N+1 MongoDB round-trips as class sizes grow.
