# DevOps Academy — Architecture

This document explains how the platform is put together and why the main decisions were made.

## 1. Goals and constraints

* **Runs anywhere with only Node.js** — no Docker or database server. Learners unzip, run three commands and start.
* **Real features, no mock-ups** — every button does something; anything not built is labelled as planned.
* **Safe by design** — the playground never executes user input; secrets never reach the browser; grading happens on the server.
* **Content as code** — all learning material lives in versioned files under `content/`, validated before it is loaded.

## 2. High-level view

```mermaid
flowchart TB
  subgraph Browser
    UI[React UI<br/>server components + small client islands]
    SIM1[Playground simulator<br/>instant feedback]
  end
  subgraph Next.js server
    RSC[Server components<br/>read data directly]
    SA[Server actions<br/>auth + Zod on every call]
    API[Route handlers<br/>/api/auth · /api/mentor · /api/certificates · /api/health]
    SVC[lib/services<br/>progress · quiz · challenge · playground]
    ENG[Pure engines<br/>grading · access rules · streaks · simulator]
  end
  DB[(SQLite file via Prisma + libSQL)]
  GEM[[Gemini API]]
  UI --> RSC & SA & API
  SA --> SVC --> ENG
  API --> SVC
  SVC --> DB
  RSC --> DB
  API -->|server-side key| GEM
  SIM1 -. same code .- ENG
```

### Request types

| Kind | Used for | Notes |
|---|---|---|
| Server components | Reading pages | Query Prisma directly; `requireUser()` / `requireAdmin()` at the top |
| Server actions (`lib/actions/*`) | All mutations | Each action re-checks the session/role and validates input with Zod |
| Route handlers (`app/api/*`) | Streaming AI, PDFs, auth, health | Same checks as actions |

## 3. Data layer

* **SQLite** in `data/devops-academy.db`, accessed through **Prisma 7** with the **libSQL driver adapter** (`lib/database/client.ts`). The same code works with a remote libSQL/Turso URL.
* **Lists are JSON columns** (SQLite has no arrays). `lib/json.ts` provides typed readers (`strings`, `numbers`, `records`).
* **Migrations** live in `prisma/migrations`. `scripts/setup.ts` applies them with a small runner (`lib/database/migrate.ts`) that records them in Prisma's `_prisma_migrations` table, so `npm run setup` needs no extra binaries and stays compatible with `prisma migrate`.
* **35 models**, grouped as:
  * Auth: `User`, `Session`, `Account`, `Verification` (Better Auth)
  * Curriculum: `Course` → `Module` → `Lesson`, `Video`
  * Challenge: `ChallengeDay`, `ChallengeEnrollment`, `ChallengeProgress`
  * Assessment: `Question`, `Answer`, `Quiz`, `QuizQuestion`, `QuizAttempt`
  * Practice: `PlaygroundExercise`, `PlaygroundAttempt`, `Lab`, `LabExercise`, `LabCompletion`, `Project`, `ProjectCompletion`, `InterviewQuestion`
  * Learner data: `CourseEnrollment`, `LessonProgress`, `Bookmark`, `PersonalNote`, `StudyActivity`, `Achievement`, `UserAchievement`, `Certificate`
  * AI: `AIConversation`, `AIMessage`, `AIContentDraft`
* Deleting a user cascades to all of their personal data.

## 4. Content pipeline

```text
content/*.yaml|json ──► lib/content/load.ts (Zod schemas, cross-reference checks)
                    ──► lib/database/seed-content.ts (one transaction, idempotent upserts)
```

* Stable keys (`slug`, `course:NN` for questions, day numbers) make re-seeding update rows in place instead of duplicating them.
* Quizzes are generated from the question bank: one per course (10 questions, 15 min), one per challenge day (5 questions), three weekly assessments (15 questions, 25 min) and the final exam (30 questions, 45 min).
* Admin edits are stored in the database. Re-running setup re-applies the files (videos added by admins are kept).

## 5. Engines (pure, unit-tested)

| Module | Responsibility |
|---|---|
| `lib/playground/simulator.ts` | In-memory model of a Linux filesystem and shell (pipes, `&&`, redirection, variables, scripts), a Git repository (staging, commits, branches, fast-forward and merge commits, remotes) and a Docker host (images, containers, build from a Dockerfile, Compose). Deterministic IDs so output is reproducible. |
| `lib/playground/validate.ts` | Replays the learner's commands from the exercise's initial state and evaluates rules (files, cwd, git state, docker state, YAML paths, regex). |
| `lib/quiz/grade.ts` | Grades all 7 question types; normalises typed commands; draws and shuffles questions; enforces time limits with a grace period. |
| `lib/challenge/rules.ts` | Sequential/flexible access, pause, completion rules, weekly progress. |
| `lib/progress/streak.ts`, `achievements.ts` | Streaks from activity dates; badge criteria. |

### Why a simulator instead of real containers?

Running learner commands for real would need sandboxed containers per user, network isolation and cleanup — and would let anyone run arbitrary code on the host. A simulator is safe, instant, works offline, and lets exercises be validated precisely. The trade-off is that only supported commands work; unknown commands get a clear "not supported in the simulator" message, and labs cover real execution on the learner's own machine.

### Trusting results

The browser runs the simulator for instant feedback, but **the server never trusts the browser's state**: `checkExercise` replays the submitted command list on the server and validates that. Quiz answer keys and explanations are only sent after submission, and grading uses the exact question draw stored with the attempt.

## 6. AI

* `lib/ai/gemini.ts` calls the Gemini REST API (`streamGenerateContent` with SSE) using a key read from the server environment, sent in a header — never to the browser.
* `app/api/mentor/route.ts` validates input, enforces a per-user limit (30 messages/hour, counted from stored messages so it survives restarts), stores the conversation, and streams text back.
* The system prompt (`lib/ai/prompts.ts`) forbids claiming to have run commands, inventing links, or handling secrets, and adapts to beginner/professional mode and the current lesson.
* The admin **AI content studio** generates drafts (scripts, outlines, tutorials, quizzes, storyboards…). Drafts must be approved and then published; published scripts appear labelled **"AI-generated script (no video)"**. The platform never claims to have produced audio or video it did not produce.

## 7. Video policy

Lessons never contain auto-generated video links. A `Video` row has a `source` (`EXTERNAL_EMBED`, `AI_SCRIPT`, `AI_AUDIO`, `AI_RENDERED`) and a `verifiedAt` timestamp. Learners only see external videos an admin has marked verified; each is labelled with its type. YouTube embeds use `youtube-nocookie.com`, the only third-party frame allowed by the Content Security Policy.

## 8. Security model

See [SECURITY.md](../SECURITY.md) for the summary. Key points:

* Better Auth with scrypt-hashed passwords, HttpOnly session cookies, rate-limited sign-in/sign-up, trusted origins.
* First account becomes admin; every admin page and action calls `requireAdmin()` on the server.
* All mutations validate input with Zod and check ownership (notes, attempts, conversations, certificates).
* Markdown is rendered without raw HTML; Mermaid runs with `securityLevel: 'strict'`.
* Security headers including a CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.

## 9. Key decisions

| Decision | Alternatives | Why |
|---|---|---|
| SQLite + libSQL adapter | PostgreSQL in Docker | The learner asked for zero infrastructure; libSQL keeps a path to a hosted DB |
| Content in YAML files | CMS / DB-only | Reviewable in Git, validated by schemas, easy to contribute |
| Server actions for mutations | REST for everything | Less boilerplate, typed end to end, auth enforced per action |
| Simulator | Real containers per user | Safety, offline use, precise validation |
| Server-side quiz grading | Client grading | Answer keys never leave the server |
| Gemini via REST | SDK | Small surface, easy streaming, no extra dependency |
