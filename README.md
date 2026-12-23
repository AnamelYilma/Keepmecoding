<p align="center">
  <img src="public/images/logo.png" alt="Keep Me Coding logo" width="110" />
</p>

<h1 align="center">Keep Me Coding</h1>

<p align="center">
  Daily hands-on coding practice for developers who want to keep their coding intuition sharp.
  <br />
  <a href="https://keepmecoding.ethiodeploy.xy">Website</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#how-it-works">How it works</a>
  ·
  <a href="#ai-agents-via-mcp">AI agents (MCP)</a>
</p>

Keep Me Coding is an open-source practice tool built around writing code by hand. You pick a track, level, challenge type, and language, generate a structured challenge prompt for an AI of your choice, and solve the result in an isolated browser workspace. A server-side judge reviews your code, shows where it breaks, and gives you a path to the fix. There is no AI autocomplete in the editor on purpose.

The app runs in Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, CodeMirror 6, Supabase Auth and Postgres, and the Google Gemini API. Supabase and the AI judge are optional for local development: with no `.env.local`, the built-in library and workspace still run in a local-only mode.

![Keep Me Coding workspace](public/images/editor.webp)

*The workspace: files and notes on the left, the code editor in the center, and the task on the right.*

## Contents

- [Why Keep Me Coding](#why-keep-me-coding)
- [Features](#features)
- [Built-in curriculum](#built-in-curriculum)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Supabase setup](#supabase-setup)
- [AI judge](#ai-judge)
- [How it works](#how-it-works)
- [AI agents via MCP](#ai-agents-via-mcp)
- [Challenge format and authoring](#challenge-format-and-authoring)
- [Project structure](#project-structure)
- [Pages](#pages)
- [API routes](#api-routes)
- [Checks and testing](#checks-and-testing)
- [Contributing](#contributing)
- [Security and privacy](#security-and-privacy)

## Why Keep Me Coding

AI tools can write code faster than ever, so it is easy to stop typing and lose the instinct that comes from building things by hand. Keep Me Coding keeps that practice deliberate:

- You read a real product problem and write the solution yourself.
- The editor has no AI suggestions, so the thinking stays with you.
- Challenges explain the business rules, edge cases, and what to learn before you start.
- Feedback points to the failing behavior and helps you reason toward the fix.
- Progress, repeated practice, and harder challenges keep the habit going.

## Features

### Practice workspace

- 3-column workspace: file tree, plan, and notes on the left; CodeMirror 6 editor and console in the center; task, cheat sheet, and feedback on the right.
- Editable and read-only files per challenge, with multi-file support.
- Language support for TypeScript, JavaScript, Python, Go, Rust, PHP, SQL, and HTML/CSS.
- Type-aware guidance and completions for TypeScript/JavaScript in a browser worker. The worker loads TypeScript lib files from `public/ts-lib/<version>/` so nothing is fetched from a CDN.
- Completion support for Go, Python, Rust, and PHP, plus syntax linting and diagnostics.
- A browser test runner executes TypeScript and JavaScript tests in an isolated Web Worker with timeout protection, console logs, and scratch expressions.
- Other languages get local static syntax and contract checks in the browser, then full grading through the server judge.
- Drafts, practice plans, spaced repetition, and practice history are kept in the browser.

### Challenges and library

- 60 built-in challenges across 5 languages: TypeScript, Go, Python, PHP, and Rust.
- 10 tracks, 12 levels, and 7 challenge types.
- Paste a tagged challenge from any AI chat, or generate one with the built-in prompt wizard.
- Challenge library with server-side search, filters, sorting, and pagination across built-in, public community, private, and shared challenges.
- Visibility options when creating a challenge: temporary (solve once in the browser tab), private (invite-only), or public (listed for all signed-in members).
- Private challenges can be shared through invite links (`/join/[token]`), including optional expiry, max uses, and single-email targeting. Authors can revoke links and remove members.
- Challenge authors can see who started and completed their challenges, but not their submitted code.
- Reference solutions and author explanations are stored separately and revealed after a passing submission.
- Members can report public challenges (up to 20 reports per day). A site admin can review reports and hide, unhide, or dismiss them at `/admin/reports`.

### Accounts and progress

- Email and password accounts with Supabase Auth.
- Sign-up collects name, developer role, experience level, and optional gender.
- Email confirmation and password reset links are handled through `/auth/callback`.
- Practice history syncs to the account when signed in, and stays in local storage when signed out.
- Settings for profile, password, your own Gemini key, AI agent keys, and account deletion.
- Resend email confirmation (`/resend-confirmation`) and clear link error recovery (`/auth/link-error`).

### AI judge

- Server-side `/api/judge` route. Keys never reach the browser.
- Three modes: `evaluate`, `giveup`, and `compare_explanation`.
- Line-level feedback, verdict, mistake type, model trace, advice, and solution alternatives.
- Uses Google Gemini through `AI_API_KEY`, with a model fallback list and a 10-second timeout per attempt.
- Allows 20 free AI checks per day (UTC) per user on the site key, and refunds the check if Google fails to answer.
- Users can add their own Gemini key in **Settings -> Account** (`/settings/account`) to bypass the daily site limit. The key stays in the browser, is checked through `/api/ai-key`, and is never stored or logged on the server.
- Falls back to a deterministic local evaluator when no AI key is configured, for pasted and built-in challenges.

### AI agents (MCP)

- Remote MCP endpoint at `/api/mcp` using Streamable HTTP, plus a setup guide page at `/mcp`.
- Personal agent keys stored as SHA-256 hashes. Up to 5 active keys per account.
- Agents can fetch the challenge format, create private challenges, and list the user's challenges.
- Agent-created challenges are always private. The 20-per-hour creation limit is shared across web and MCP creation and tracked in `challenge_creations` so deleting a challenge does not free a slot.

### Security and data protection

- Supabase Row Level Security (RLS) on all user-facing tables.
- Server-only service role key used only for trusted library operations (such as reading hidden solutions and recording passing attempts).
- Completion integrity: solvers can start attempts, but only the server can mark `completed_at`.
- Ownership and login checks on server routes, plus protected-page redirects in `src/lib/supabase/proxy.ts` when Supabase is configured.
- Security headers set in `next.config.ts`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `poweredByHeader: false`.
- Database-enforced text size limits, hourly creation log (`challenge_creations`), and daily judge allowance (`judge_usage`).
- Payload limits, timeouts, and structured API errors.
- `.env` is ignored by git. Only `.env.example` with placeholder values is committed.

## Built-in curriculum

The built-in library ships 60 challenges: 12 each for TypeScript, Go, Python, PHP, and Rust.

| Language | Challenges |
| --- | ---: |
| TypeScript | 12 |
| Go | 12 |
| Python | 12 |
| PHP | 12 |
| Rust | 12 |
| **Total** | **60** |

The prompt generator supports 8 language choices: TypeScript, JavaScript, Python, Go, Rust, PHP, SQL, and HTML/CSS. (The MCP `get_challenge_format` tool supports all of these except HTML/CSS, because the validator requires one editable language.)

### Tracks

| # | Track | Focus |
| ---: | --- | --- |
| 1 | Backend authentication and access control | JWT validation, token rotation, sessions, OAuth2, RBAC, password hashing |
| 2 | Frontend UI and component craft | Responsive layouts, design tokens, interactive widgets, accessibility, micro-states |
| 3 | Frontend auth and guarded forms | Login and signup flows, validation state machines, route protection, session persistence |
| 4 | Frontend state and optimistic flows | Stores, debouncing, optimistic updates, race condition defense, async teardown |
| 5 | Backend business logic and domain rules | Business invariants, validation pipelines, transformations, transactions, errors |
| 6 | API and database persistence | REST and GraphQL endpoints, SQL, migrations, transactions, caching, pagination |
| 7 | Data security and runtime hardening | Timing attacks, sanitization, injection defense, constant-time checks, boundaries |
| 8 | Distributed systems and cloud workers | Queues, idempotency keys, background jobs, retry backoff, webhook pipelines |
| 9 | CLI, tooling and file parsers | CLI utilities, streaming parsers, binary decoders, AST transforms, memory use |
| 10 | Mobile and offline synchronization | Offline storage, optimistic queues, delta reconciliation, reconnects, platform bridges |

### Levels

| Levels | Band | Typical scope |
| --- | --- | --- |
| 1-2 | Starter | 1 focused function, 2-3 tests, 5-15 lines to write |
| 3-5 | Core | 2-3 functions, 3-5 tests, 10-25 lines to write |
| 6-8 | Advanced | 4-5 functions, 5-7 tests, 18-40 lines to write |
| 9-12 | Expert | 6-8 functions, 7-10+ tests, 25-50 lines to write |

Level controls size and strictness, not the topic. Every level practices working behavior, code quality, input validation, security, and edge cases together.

### Challenge types

`Fix Bug`, `Build Logic`, `Code Review`, `Refactor`, `Find Bug`, `Edge Cases`, `Explain & Analyze`

## Quick start

### Prerequisites

- Node.js 20.9 or newer and npm.
- Optional: a Supabase project for accounts, the challenge library, history sync, invites, and agent keys.
- Optional: a Google AI Studio API key for live Gemini judging.

### Run locally

```bash
git clone https://github.com/AnamelYilma/Keepmecoding.git
cd Keepmecoding
npm install
npm run dev
```

Open <http://localhost:3002>.

`npm run dev` and `npm run build` run `scripts/copy-ts-lib.mjs` first. It copies the TypeScript `.d.ts` files needed by the browser editor worker into `public/ts-lib/<version>/`.

### Local-only mode

With no `.env.local`:

- `/challenges`, `/studio`, and `/prompt` open without sign-in.
- The 60 built-in challenges are available, and you can paste your own tagged challenges.
- The workspace and TypeScript/JavaScript browser test runner work.
- Practice history is stored in the browser.
- Judge calls use the deterministic local evaluator when `AI_API_KEY` is missing.
- Account features, the cloud challenge library, invites, reports, and MCP keys are unavailable.

When Supabase **is** configured, signed-out visitors to `/challenges`, `/studio`, `/prompt`, `/history`, `/settings`, and `/admin` are redirected to `/login`. Public pages (`/`, `/about`, `/mcp`, `/privacy`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/resend-confirmation`, and `/join/[token]`) stay open.

### Full local setup

Copy the environment template and fill it in:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Then follow [Supabase setup](#supabase-setup) and [AI judge](#ai-judge).

## Environment variables

`.env.example` is the source of truth. Never commit real credentials.

| Variable | Required | Purpose |
| --- | --- | --- |
| `AI_API_KEY` | For live AI judging | Google AI Studio Gemini API key. Without it, pasted and built-in challenges use the deterministic local evaluator. Library challenge grading needs a live key. |
| `AI_MODEL` | No | Preferred Gemini model. Defaults to `gemini-flash-lite-latest`. The route falls back to `gemini-flash-lite-latest`, then `gemini-flash-latest`. |
| `NEXT_PUBLIC_SUPABASE_URL` | For account features | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | For account features | Supabase publishable key, safe for the browser. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Legacy alternative to the publishable key. Read only when `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is empty. |
| `SUPABASE_SERVICE_ROLE_KEY` | For library judging and server storage | Server-only service role key. Never put this in a `NEXT_PUBLIC_` variable or send it to the browser. |
| `NEXT_PUBLIC_SITE_URL` | In production | Public origin used in auth email links, MCP challenge links, `robots.txt`, and `sitemap.xml`. Defaults to `http://localhost:3002` in development. In production, auth emails are blocked until it is set. |

## Supabase setup

1. Create a Supabase project.
2. Run every SQL file in `supabase/migrations/` in filename order. You can use the Supabase SQL Editor or your normal migration runner.

   The migrations create:
   - `challenges`, `challenge_solutions`, and `challenge_attempts` (only the server can write `completed_at`)
   - `challenge_invites`, `challenge_access`, atomic invite acceptance, recipient-checked invite previews, and member removal and revoke support
   - `agent_api_keys` and the `agent_*` security definer functions
   - `practice_history` for account-synced history
   - `judge_usage` (daily AI check allowance with server-side refund on Google failure)
   - `challenge_creations` (logs creations so the 20-per-hour limit holds even after deleting a challenge)
   - `challenge_reports` and `hidden_at` moderation support for `/admin/reports`
   - RLS policies, write/size constraints, grants, and helper functions for each table

3. In Supabase Auth URL Configuration:
   - Site URL: `http://localhost:3002` for development, or your production origin. Use the origin only, with no path such as `/challenges`, because the email templates add their own path.
   - Redirect URLs include `http://localhost:3002/auth/callback` and your production `/auth/callback` URL.
4. Copy the 5 email templates in `supabase/templates/` (`confirm-signup.html`, `reset-password.html`, `change-email.html`, `invite.html`, `magic-link.html`) into Supabase Auth email templates. Their links work on any device; the Supabase default links only work in the browser that asked for the email. Update the logo and domain URLs in them if you deploy to a different domain.
5. Put the project URL, publishable key, service role key, and site URL into `.env.local`.
6. Optional: make yourself the site admin, who reviews reports at `/admin/reports`. Run this in the SQL Editor with your own email:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'you@example.com';
   ```

## AI judge

`POST /api/judge` expects a challenge, the user's files, and an optional mode.

- `evaluate`: grades the submission, returns a verdict, line feedback, and next steps. For library challenges, reference solutions and `fix` details are withheld until the verdict is `PASS`.
- `giveup`: returns a step-by-step walkthrough and multiple solution approaches after the developer gives up.
- `compare_explanation`: compares the developer's explanation with the reference after they pass a library challenge.

Request handling:

- Requires a signed-in user when Supabase is configured.
- Loads the authoritative challenge and reference solution from the database when `challengeId` is present. The client cannot spoof the reference.
- Rejects oversized payloads: more than 20 files, more than 200,000 characters of task and code (`413`), or a full AI prompt over 300,000 characters (`413`).
- Allows 15 submissions a minute and 20 free AI checks a day (UTC) for each user on the site key. Users who send their own Gemini key in the `x-user-ai-key` header have no daily limit here. A free check is refunded when Google fails to answer.
- Calls Gemini with a 10-second timeout per attempt, then tries the fallback models (`AI_MODEL`, `gemini-flash-lite-latest`, `gemini-flash-latest`).
- When no usable `AI_API_KEY` is configured, uses the deterministic local evaluator for pasted and built-in challenges. Library grading returns `503` instead of grading without the live judge.
- Records a passing library attempt in `challenge_attempts` and unlocks the author explanation, reference solution, and sources.

## How it works

1. **Choose a practice target.** Pick a track (1-10), level (1-12), challenge type, and language in the prompt wizard, or open a built-in challenge.
2. **Create or paste a challenge.** Copy the generated prompt into any AI chat. Paste the tagged response into Keep Me Coding. The parser accepts common tag variations and strips outer code fences.
3. **Solve it by hand.** Edit the one editable file, read the read-only companion files, use the planner and notes, and run the local tests or checks.
4. **Submit to the judge.** The server evaluates the code and returns feedback. Passing a library challenge records completion and reveals the reference material.
5. **Track progress.** History is stored locally and synced to the account when signed in. Plans and spaced repetition help you revisit weak areas.

## AI agents via MCP

Keep Me Coding exposes a remote MCP server so your AI agent can create private practice challenges in your account.

### Setup

1. Sign in and open **Settings -> AI agents** (`/settings/agents`). Setup examples are also available on the public guide page at `/mcp`.
2. Create a personal key. The full key is shown once and only its SHA-256 hash is stored.
3. Connect your client to the endpoint:

   - URL: `<NEXT_PUBLIC_SITE_URL>/api/mcp`
   - Transport: Streamable HTTP
   - Header: `Authorization: Bearer kmc_...`

### Client examples

Claude Code:

```bash
claude mcp add --transport http --scope user keepcoding https://your-domain.example/api/mcp --header "Authorization: Bearer <your key>"
```

Cursor (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "keepcoding": {
      "url": "https://your-domain.example/api/mcp",
      "headers": { "Authorization": "Bearer ${env:KEEPCODING_KEY}" }
    }
  }
}
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.keepcoding]
url = "https://your-domain.example/api/mcp"
bearer_token_env_var = "KEEPCODING_KEY"
```

### MCP tools

| Tool | What it does |
| --- | --- |
| `get_challenge_format` | Returns authoring instructions and the exact tagged format for a track, level, type, and language. |
| `create_challenge` | Validates tagged challenge text and saves it as a private challenge in the key owner's account. Returns a link or validation errors to fix. |
| `list_my_challenges` | Lists the owner's challenges (titles and metadata only), newest first. |

Limits and rules:

- Agent-created challenges are always `private`. The developer decides whether to publish.
- Up to 5 active keys per account. Revoke a key at any time; it stops working immediately.
- 20 new challenges per hour across the account (shared across web and MCP creation; deleting a challenge does not free a slot).
- Challenge text is capped at 300,000 characters and request bodies at 1.5 MB.
- Key checks and writes run in `SECURITY DEFINER` database functions. The MCP route does not use the service role key.

## Challenge format and authoring

Challenges are plain tagged text. The parser reads these blocks:

```text
---METADATA---
track: 6
level: 3
type: Fix Bug
topic: Caching
title: Cart Price Snapshot
summary: One or two plain sentences about the problem.
editableLanguage: typescript
editableFiles: [src/cart.ts]

---TASK---
The learner-facing task. Levels 1-5 use guided headers, levels 6-12 use advanced headers.

---FILE: src/cart.ts---
The single editable starter file.

---FILE: src/types.ts (readonly)---
Optional read-only companion file.

---TESTS---
Input: calculateTotal([{ price: 500, qty: 2 }])
Expected: 1000
Description: Adds line totals.

---REFERENCE---
The complete final content of the editable file. It is hidden from solvers until they pass.

---TEST_CODE---
Optional runnable test harness for the local console.
```

Optional blocks for review and explanation tasks: `---ANSWER_FILE: review.md---` or `---ANSWER_FILE: answer.md---`.

### Writing content

Read these first:

- `content/RULES.md` for writing style, section order, and technical rules.
- `content/WORKER_BRIEF.md` for the brief on writing new challenges.
- `content/LEGACY_BRIEF.md` for rewriting built-in challenges.
- `content/REWRITE_PROMPT.md` for shortening legacy task explanations to the short layout.
- `content/HANDOFF.md` for current content status and database push instructions.
- `content/PLAN.md` and `Better Topic.md` for topic coverage.
- `PRODUCT.md` for product principles and brand commitments.

Validate a challenge before pushing:

```bash
npx tsx content/tools/gate.ts content/challenges/<file>.txt --verbose
```

The gate parses and validates the challenge, lints the task text, prepares the challenge, and for TypeScript and Go runs strict type checks, starter-failure checks, and reference-passing tests. It exits with code 1 on any error.

## Project structure

```text
src/
  app/                         Next.js app router pages and API routes
    about/                     story and product background page
    admin/reports/             site admin challenge report moderation page
    api/                       17 route handlers (see API routes table below)
    auth/                      auth actions, shared forms, callback handler, link-error page
    challenges/                library, create (/challenges/create), and detail (/challenges/[id]) pages
    forgot-password/           request password reset page
    history/                   practice history and progress page
    join/[token]/              invite link preview and accept page
    login/                     sign-in page
    mcp/                       public MCP setup guide page
    privacy/                   privacy policy page
    prompt/                    prompt wizard page
    resend-confirmation/       resend email confirmation page
    reset-password/            set new password page
    settings/                  account (/settings/account) and AI agents (/settings/agents)
    signup/                    account registration page
    studio/                    3-column challenge workspace
    robots.ts, sitemap.ts      crawler rules and public sitemap
  components/                  UI: challenges, common, home, marketing, navigation, result, ui, workspace
  lib/
    account/                   account validation schemas
    challenges/                challenge schemas, prepare, library queries, built-in data (5 languages)
    editor/                    CodeMirror language support, completions, TS worker, linting
    history/                   history schemas
    judge/                     judge prompts, response parser, deterministic evaluator
    parser/                    tagged challenge parser and validator
    prompts/                   master prompt, tracks, levels, types, and languages
    runner/                    browser sandbox test runner
    storage/                   history, drafts, plans, spaced repetition, browser AI key, clear-user-data
    supabase/                  browser, server, admin, and session proxy clients
    types/                     shared TypeScript types
    agent-keys.ts, ai-key.ts, clipboard.ts, env.ts, errors.ts, rate-limit.ts, sample-challenges.ts, utils.ts
  __tests__/                   verification scripts
supabase/
  migrations/                  database schema, RLS policies, triggers, RPC functions
  templates/                   5 auth email HTML templates
content/
  challenges/                  92 backend challenge files (TypeScript and Go)
  legacy/                      60 built-in challenge files (all 5 languages)
  tools/                       gate.ts, push.ts, swap-legacy.ts
public/
  images/                      logo and product images
  ts-lib/                      generated TypeScript lib files for the editor worker
scripts/
  copy-ts-lib.mjs              predev/prebuild TypeScript lib copier
```

## Pages

| Path | Access | Purpose |
| --- | --- | --- |
| `/` | Public (signed-in users redirect to `/challenges`) | Landing page and practice loop overview. |
| `/about` | Public | Story behind Keep Me Coding. |
| `/mcp` | Public | Setup guide for connecting MCP clients. |
| `/privacy` | Public | Data, AI judge, and own-key privacy policy. |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/resend-confirmation`, `/auth/link-error` | Public | Account authentication and email recovery flows. |
| `/join/[token]` | Public preview, sign-in to accept | Preview and accept private challenge invite links. |
| `/challenges` | Protected when Supabase is configured | Browse, search, filter, and sort built-in, public, shared, and personal challenges. |
| `/challenges/create` | Protected when Supabase is configured | Generate a prompt, paste tagged output, and save as temporary, private, or public. |
| `/challenges/[id]` | Protected when Supabase is configured | Challenge details, invites, members, attempts, reporting, and owner editing. |
| `/studio` | Protected when Supabase is configured | 3-column coding workspace and judge feedback view. |
| `/prompt` | Protected when Supabase is configured | Standalone prompt wizard for external AI chats. |
| `/history` | Protected when Supabase is configured | Practice history, pass rate, and language progress. |
| `/settings/account` | Protected when Supabase is configured | Profile, password, own Gemini key, and account deletion. |
| `/settings/agents` | Protected when Supabase is configured | Create, list, and revoke MCP agent keys. |
| `/admin/reports` | Site admin only | Review reported challenges and hide, unhide, or dismiss reports. |

## API routes

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/judge` | `POST` | Evaluate, give-up walkthrough, or compare explanation. |
| `/api/ai-key` | `POST` | Test a user's own Gemini key without storing or logging it (10 requests/minute). |
| `/api/transpile` | `POST` | Transpile TypeScript files and collect syntax diagnostics for the browser runner (60 requests/minute). |
| `/api/challenges` | `GET`, `POST` | Search, filter, sort, and paginate the library; create a challenge (20/hour limit). |
| `/api/challenges/[id]` | `GET`, `PATCH`, `DELETE` | Read, update, or delete a challenge with visibility rules. |
| `/api/challenges/[id]/attempts` | `POST` | Start an attempt on a visible challenge. |
| `/api/challenges/[id]/solution` | `GET` | Read the reference material after passing (or as owner). |
| `/api/challenges/[id]/invites` | `GET`, `POST`, `DELETE` | List, create, or revoke invite links (author only). |
| `/api/challenges/[id]/members` | `GET`, `DELETE` | List enrolled members and remove access (author only). |
| `/api/challenges/[id]/report` | `POST` | Report a public challenge to the site admin (20 reports/day). |
| `/api/invites/[token]` | `GET`, `POST` | Preview an invite (read-only, recipient-checked) and accept it. |
| `/api/admin/reports` | `GET`, `POST` | List reported/hidden challenges and hide, unhide, or dismiss them (site admin only). |
| `/api/history` | `GET`, `POST`, `DELETE` | Account-synced practice history. |
| `/api/account` | `GET`, `PATCH`, `DELETE` | Profile, password, and account deletion. |
| `/api/agent-keys` | `GET`, `POST` | List keys and create a key (up to 5 active). |
| `/api/agent-keys/[id]` | `DELETE` | Revoke a key. |
| `/api/mcp` | `GET`, `POST`, `DELETE` | Remote MCP server using a personal agent key. |
| `/auth/callback` | `GET` | Verify Supabase email links and redirect safely. |

## Checks and testing

Run the full verification set:

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

`npm test` runs 23 TypeScript verification scripts with `tsx`. It covers built-in content summaries, editor guidance, parser and judge checks, the end-to-end workflow, marketing and workspace checks, auth flows, invites, MCP, challenge type levels, error handling, web quality audit, production bugs, editor support, challenge management, IDE updates, judge model selection, pre-prod audit fixes, and pre-deploy fixes.

Challenge content has its own gate:

```bash
npx tsx content/tools/gate.ts content/challenges/<file>.txt --verbose
```

## Contributing

1. Open an issue or start a focused branch for your change.
2. Keep changes small and consistent with the existing structure, naming, and styling.
3. Add or update tests when behavior changes.
4. Check secrets before every commit: `.env` and `.env.local` stay out of git.
5. Run `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` before opening a pull request.
6. For challenge content, run the content gate on every changed challenge file.
7. Describe what changed, what you checked, and any remaining risks in the pull request.

Frontend rules live in `AGENTS.md` and `PRODUCT.md`. In short: dark zinc surfaces, mint title bands, square corners, Schibsted Grotesk for site text, Geist Sans for the workspace, Geist Mono for code, no AI slop, no fake metrics, and no AI autocomplete in the editor.

## Security and privacy

- Do not commit real keys, tokens, or passwords. Only `.env.example` with dummy values belongs in git.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never expose it in client code or `NEXT_PUBLIC_` variables.
- The judge route loads challenge data and reference solutions from the database instead of trusting client-supplied answers.
- A user's own Gemini key stays in their browser (`src/lib/storage/ai-key.ts`). It lasts until the tab closes, or in `localStorage` as plain text if they choose to remember it, and is removed on sign-out. It is sent in the `x-user-ai-key` header to `/api/judge` and `/api/ai-key`, passed to Google for that request, and never stored, logged, or used for anyone else.
- Submitted code is sent to the Keep Me Coding server judge. Depending on configuration, the judge may send it to Google Gemini for evaluation.
- Challenge authors cannot read solver code from activity records. They can see who started and completed their challenge.
- Private challenges are visible only to the creator and invited users. Public challenge reference solutions unlock after a passing submission.
- Agent keys are shown once, stored as SHA-256 hashes, limited to 5 active keys per account, and can be revoked at any time.

The privacy policy page in the app (`/privacy`) describes what the deployed site stores.
