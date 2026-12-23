# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers learning to code and working developers who want deliberate practice writing code by hand.

## Product Purpose

Keep Me Coding is an open-source tool for keeping coding intuition sharp through hands-on practice. Success means understanding a challenge, solving it in an isolated editor, and learning from evaluation feedback.

## Positioning

Keep Me Coding combines externally generated structured challenges, a focused multi-file coding workspace, and a private server-side AI judge in one practice loop.

## Operating Context

Users choose a track, difficulty, challenge type, and language; send a generated prompt to an AI of their choice (or connect an AI agent via MCP); paste the tagged response into Keep Me Coding; write code in the browser; and submit it for feedback. 60 built-in challenges across TypeScript, Go, Python, PHP, and Rust are available for practice.

## Capabilities and Constraints

- The 3-column workspace presents challenge instructions, editable and read-only files, plan/notes, a browser test runner for TypeScript/JavaScript, static syntax checks for other languages, and verification feedback. There is no AI autocomplete in the editor.
- CodeMirror 6 supports TypeScript, JavaScript, Python, Go, Rust, PHP, SQL, and HTML/CSS.
- Challenge evaluation is sent through the server-side `/api/judge` route using Google Gemini (with a deterministic local evaluator fallback for pasted and built-in challenges when no key is configured).
- Users receive 20 free AI checks per day (UTC) on the site key (refunded when Google fails), or can supply their own Gemini key in Account settings. User keys stay in the browser (`sessionStorage` by default, or `localStorage` if remembered), are tested via `/api/ai-key`, and are never stored or logged on the server.
- Email and password accounts use Supabase Auth. Sign-up collects a name, developer role, experience level, and optional gender.
- Account confirmation, email resend, and password reset use Supabase email links routed through `/auth/callback` (with `/auth/link-error` and `/resend-confirmation` recovery pages).
- Practice history is stored locally in the browser and synced to the user's account (`/api/history`, `/history`) when signed in.
- The challenge library supports server-side search, filtering, sorting, and pagination across 60 built-in challenges, public community challenges, shared invited challenges, and each signed-in user's private challenges.
- Private challenges can be shared through invite links (`/join/[token]`) with optional expiry, max uses, and single-email targeting. Authors can revoke invite links and remove member access.
- Challenge creators can see who started and completed their challenges, but cannot access solvers' code from activity records.
- Community challenge reference solutions are stored separately from solver-visible challenge content and are revealed after a passing submission. Only the server can record `completed_at`.
- Signed-in members can report public challenges (up to 20 per day). Site admins review reports and hide, unhide, or dismiss challenges at `/admin/reports`.
- Remote MCP support (`/api/mcp`, guide at `/mcp`) lets developers connect AI agents with hashed personal keys (`/settings/agents`, max 5 active) to fetch the challenge format, list their challenges, and save private challenges.
- Challenge creation is limited to 20 new challenges per hour across web and MCP, tracked in `challenge_creations`.

## Brand Commitments

- Product name: Keep Me Coding.
- Site pages use a dark zinc foundation with mint (`#88BDA4`) title areas, Schibsted Grotesk for headings and text, and Handjet only for very large words. The wordmark is Geist Sans. The code editor workspace keeps Geist sans-serif for UI text. Code is always Geist Mono.
- Keep the experience focused on hands-on developer practice. Avoid invented testimonials, metrics, and promotional claims.

## Evidence on Hand

- The repository includes the working browser editor, private judge route, remote MCP endpoint, reporting and admin moderation flow, 60 built-in challenges, logo, and workspace screenshot (`public/images/editor.webp`).
- No customer testimonials, usage metrics, or production video are present.

## Product Principles

- Keep the developer responsible for writing and changing their solution.
- Make challenge requirements and evaluation feedback clear.
- Keep the practice flow focused and free of distractions.
