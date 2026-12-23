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

Users choose a track, difficulty, challenge type, and language; send a generated prompt to an AI of their choice; paste the tagged response into Keep Me Coding; write code in the browser; and submit it for feedback. A built-in sample challenge is available for trying the workspace.

## Capabilities and Constraints

- The workspace presents challenge instructions, editable and read-only files, and verification feedback.
- Challenge evaluation is sent through the server-side `/api/judge` route.
- Email and password accounts use Supabase Auth. Sign-up collects a name, developer role, experience level, and optional gender.
- Account confirmation and password reset use Supabase email links routed through `/auth/callback`.
- Practice history is stored locally in the browser.
- The challenge library includes built-in examples, public community challenges, and each signed-in user's private challenges.
- Challenge creators can see who started and completed their challenges, but cannot access solvers' code from activity records.
- Community challenge reference solutions are stored separately from solver-visible challenge content and are revealed after a passing submission.

## Brand Commitments

- Product name: Keep Me Coding.
- Site pages use a dark zinc foundation with mint (`#88BDA4`) title areas, Schibsted Grotesk for headings and text, and Handjet only for very large words. The wordmark is Geist Sans. The code editor workspace keeps Geist sans-serif for UI text. Code is always Geist Mono.
- Keep the experience focused on hands-on developer practice. Avoid invented testimonials, metrics, and promotional claims.

## Evidence on Hand

- The repository includes a working browser editor, a private judge route, and built-in sample challenges.
- No customer testimonials, usage metrics, production video, or product photography are present.

## Product Principles

- Keep the developer responsible for writing and changing their solution.
- Make challenge requirements and evaluation feedback clear.
- Keep the practice flow focused and free of distractions.
