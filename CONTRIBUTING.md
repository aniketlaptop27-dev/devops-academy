# Contributing to DevOps Academy

Thanks for helping people learn DevOps!

## Ground rules
* **Real content only.** Never add made-up YouTube links, fake statistics or placeholder buttons. If something isn't built yet, label it as planned. Link to official documentation.
* **No code execution** in the playground: extend the simulator in `lib/playground/simulator.ts` instead.
* Keep secrets out of commits. Use `.env` locally, and update `.env.example` (without values) when adding a variable.

## Workflow
1. Fork, then create a branch: `git switch -c feat/short-description`
2. Set up locally: `npm install && npm run setup`.
3. Make your change and add or adjust tests.
4. Run everything CI runs:
   ```bash
   npm run lint && npm run typecheck && npm test && npm run build
   ```
5. Use clear commit messages (`feat: add Docker volumes lesson`, `fix: quiz timer on mobile`).
6. Open a pull request describing **what** changed and **why**. Add screenshots for UI changes.

## Adding learning content
All content lives in `content/` and is validated by the Zod schemas in `lib/validation/content.ts`:

| Folder | What |
|---|---|
| `courses/courses.json` | Course catalogue |
| `lessons/<course>.yaml` | Modules and Markdown lessons (with `terms` and official `resources`) |
| `challenge/days.json` + `challenge/week-N.yaml` | 30-day schedule and daily content |
| `quizzes/<course>.yaml` | Question bank (≥ 15 per course) |
| `playground/<category>.yaml` | Exercises with `validation` rules and a solution in `expectedCommand` |
| `labs/labs.yaml`, `projects/*.yaml`, `interview/*.yaml` | Labs, projects, interview questions |

After editing, run `npm run db:seed` (idempotent). `npm test` checks that every file is valid and that **every playground exercise is solvable** by replaying its own solution.

## Database changes
Edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name describe_change`. Commit the generated folder in `prisma/migrations/`.
