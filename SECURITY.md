# Security policy

## Reporting a vulnerability
Please **do not open a public issue**. Use GitHub's **Report a vulnerability** button (Security tab → Advisories) or contact the maintainer privately. You'll get a reply within 7 days.

## Security design (summary)
* **Secrets** (auth secret, Gemini key, database token) are read only in `lib/env/server.ts`, a server-only module validated with Zod. `.env` is git-ignored; `.env.example` contains no values. `npm run setup` generates a random `BETTER_AUTH_SECRET`.
* **No code execution.** The playground is a deterministic TypeScript simulator. User input is never passed to `eval`, a shell, `child_process` or the operating system. Unsupported commands are rejected with a message.
* **Server-side trust.** Playground checks replay commands on the server; quizzes are graded on the server using the stored question draw; answer keys and explanations are only sent after submission.
* **AI key protection.** Gemini is called only from server code with the key in a request header. The browser never sees it. Requests are size-limited and rate-limited per user (30 messages/hour).
* **Authentication & authorisation.** Better Auth with scrypt-hashed passwords and HttpOnly cookies; sign-in/sign-up rate limits; every page, server action and route handler checks the session, and admin features call `requireAdmin()` on the server. Users can only read or change their own notes, attempts, conversations and certificates.
* **Input validation.** Every server action and API route validates input with Zod (types, lengths, enums, URL schemes).
* **Safe rendering.** Markdown (including AI output) is rendered without raw HTML; Mermaid uses `securityLevel: 'strict'`; external links open with `rel="noopener noreferrer"`.
* **Headers.** Content-Security-Policy (only `youtube-nocookie.com` may be framed), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
* **Videos.** External videos are hidden from learners until an admin verifies them.
* **Dependencies** are pinned in `package-lock.json` and audited in CI (`npm audit --audit-level=high`).
* **Data minimisation.** Deleting a user cascades to all their personal data.

## Supported versions
Only the latest `main` branch receives security fixes.
