<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Keep Me Coding Agent Guide

Keep Me Coding is a site that helps people practice coding every day.

- People get challenges to try.
- People create their own challenges and share them as private, public, or temporary.
- Built-in challenges cover many languages: TypeScript, Go, Rust, PHP, and Python. Content for Rust, PHP and Python is already built.
- The main focus is TypeScript and Go.
- Accounts use email and password through Supabase.
- Users pick a track, level, type and language, paste a prompt into an AI, and get feedback from a judge.

## Secret safety (always)

- Never put real keys, tokens or passwords in code, tests or docs.
- Never commit `.env`. Only `.env.example` (dummy values) goes to git.
- Before every push, check `git status` and `git diff --staged`.

## Read first

| Document | What it covers |
| --- | --- |
| `PRODUCT.md` | Product purpose, capabilities, brand commitments, principles |
| `Better Topic.md` | The backend topic list all challenges come from |
| `content/RULES.md` | Rules for writing challenge content |
| `content/WORKER_BRIEF.md` | Brief for writing new challenges |
| `content/LEGACY_BRIEF.md` | Brief for rewriting built-in challenges |
| `content/REWRITE_PROMPT.md` | Guide for shortening challenge explanations to the short layout |
| `content/HANDOFF.md` | Current content status and database push steps |

## Purpose

- Site goal: be the best site that helps people learn, practice, and get the best practice guidance.
- Success for a user means: they understand a challenge, solve it in the editor, and learn from the feedback.

## Project layout

- `src/app`: pages and API routes (`/api/judge`, `/api/challenges`, `/api/mcp`, `/api/ai-key`, `/api/admin/reports`, `/auth/callback`, and others).
- `src/components`: UI, including the 3-column workspace.
- `src/lib`: logic (challenges, parser, judge, runner, editor, storage, Supabase).
- `supabase/migrations`: database. Change with care.
- `content/`: challenge writing and checks. Not app code.

## Implementation rules

### 7a. System design

- Split code into focused files with a clear structure.
- Keep each page light so it loads fast.
- Use existing code (parser, judge, workspace) before writing new code.
- Choose the simplest design. No extra packages without a reason.

### 7b. Frontend

- Banned AI slop: no `Sparkles`, `Zap` or `Wand2` icons, no pastel washes, no rainbow cards, no pulsing pill badges, no em dashes, no marketing buzzwords.
- Site pages: dark zinc base with full-width mint (`#88BDA4`) title areas, square corners, Schibsted Grotesk for headings and text, Handjet only for very large words (the `kmc` classes in `globals.css`).
- Code editor workspace: keeps its own dark look, with Geist Sans for text. Do not put `kmc` classes on it. The wordmark (`BrandMark`) is Geist Sans everywhere.
- Geist Mono for code everywhere.
- Feels like a developer tool, not a sales page. No fake testimonials or stats.
- Works at phone width with no sideways scroll.
- Show a loading state while content is not ready.
- Keep the 3-column workspace layout.

### 7c. Backend

- Protect data. Use database rules (RLS) and transactions, and handle repeated requests.
- Treat all input as untrusted. Check login and ownership on every server route. Never send private challenge data or reference solutions to solvers.
- Handle AI, network and database errors. Set timeouts.
- Reproduce a bug before fixing it, then fix the root cause. Never weaken tests or security.
- Keep migrations safe for existing data.
- Run tests, lint, typecheck and build. Never claim tests passed if they did not run.
- At the end, report what changed, what was checked, and the risks.

### 7d. Creativity and ideas

- Bring ideas. When asked to build something, suggest one or two better options, explain the trade-offs, and say which one you recommend.
- Give honest feedback. If a plan or a design is weak, say so and give the evidence.
- Help users understand. Explain each challenge's goal in plain words. Give hints that point the way without giving the answer. When a solution fails, show where and why.
- Make challenges more useful. Suggest realistic edge cases and clear feedback text.
- Protect against AI slop. No generic filler copy, no invented facts or numbers, no decoration without a purpose. Check every new screen against the bans in 7b.

## Checks to run

- `npm test`: runs all test scripts.
- `npm run lint` and `npx tsc --noEmit`: lint and typecheck.
- `npm run build`: production build before any deploy.
- Challenge content: `npx tsx content/tools/gate.ts <file> --verbose` must pass before push.

## Communicating with the developer

English is my second language. Use simple, clear English without losing important details.

- Answer my question first. If I ask what to do, give a direct recommendation. If I ask how or why, explain it.
- If I ask what something means, assume the topic may be new to me. Include any background I need, even if I didn't know to ask for it.
- Explain difficult ideas in everyday words that children, older adults, nontechnical readers, and experts can all follow.
- I work with several AI agents at once. Respect my time, act safely, and maintain quality and security.
- Keep replies concise by organizing the information. Skip unnecessary introductions and conclusions. Use descriptive headings, bullets, numbered steps, and nested points so I can scan the answer, find what I need, and read the details under each heading.