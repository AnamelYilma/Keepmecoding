# KeepCoding Plan and Repository Folder Structure

## 1. Project Plan Summary (from `tasks/plan.md` & `tasks/todo.md`)

### Overview
KeepCoding is a minimalist web app for daily active coding practice. Developers generate or select a tagged coding challenge, edit code by hand in an isolated multi-file browser workspace, and submit their work to a private server-side AI judge (or deterministic offline evaluator) for structured feedback.

### Architecture & Constraints
- **Framework:** Next.js `16.4.3` (App Router, Turbopack), React `19.3.0`, TypeScript, Tailwind CSS v4.
- **Editor:** CodeMirror 6 (`@uiw/react-codemirror`) multi-file editor with read-only file locks.
- **Database & Auth:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`) with PostgreSQL Row-Level Security (RLS) and RPC functions.
- **Security:** Server-side AI judge calls (`/api/judge`) via environment variables; zero client key exposure (per `consider.md`).
- **UI & Design Rules:** Dark zinc neutral foundation, clean developer utility style, no em dashes, no decorative AI hype icons or pastel washes (per `agent_learn.md`).

### Core Execution Roadmap (`tasks/plan.md` / `tasks/todo.md`)
1. **Task 1:** Project Setup and Scaffolding (Done)
2. **Task 2:** Tagged Challenge Parser and Validator Engine (Done)
3. **Task 3:** Master Prompt Generator and Ingestion UI (Done)
4. **Task 4:** Minimalist 3-Column Code Workspace (Done)
5. **Task 5:** Secure AI Judge Route (Done)
6. **Task 6:** Verdict and Result Screen (Done)
7. **Task 7:** Local History Storage and Full Loop Verification (Done)

Additional feature plans and specs (such as landing page redesigns and challenge invitations) live in `docs/superpowers/plans/` and `docs/superpowers/specs/`.

---

## 2. Repository Folder Structure (`keepmycoding`)

### Application Source (`src/`)
- **`src/app/`**: Next.js App Router pages, layouts, error boundaries, Server Actions, and API routes.
  - **`src/app/about/`**: Public `/about` page.
  - **`src/app/privacy/`**: Public `/privacy` page.
  - **`src/app/login/`, `signup/`, `forgot-password/`, `reset-password/`**: Email/password authentication screens.
  - **`src/app/auth/`**: Shared auth UI (`AuthForm.tsx`, `AuthFrame.tsx`), auth Server Actions (`actions.ts`), PKCE/token callback route (`callback/route.ts`), `link-error/`, and auth verification tests (`__tests__/`).
  - **`src/app/challenges/`**: Challenge Library (`/challenges`), Challenge Details (`/challenges/[id]`), and Challenge Creator & Interview Wizard (`/challenges/create`).
  - **`src/app/join/[token]/`**: Public invite landing page for joining shared challenges.
  - **`src/app/prompt/`**: 3-step prompt generator wizard (`/prompt`) for external AIs.
  - **`src/app/studio/`**: 3-column hands-on coding workspace (`/studio`).
  - **`src/app/settings/agents/`**: Personal MCP API key management page (`/settings/agents`).
  - **`src/app/api/`**: Server-side backend Route Handlers:
    - **`api/agent-keys/` & `api/agent-keys/[id]/`**: Create, list, and revoke personal `kmc_...` MCP API keys.
    - **`api/challenges/` & `api/challenges/[id]/`**: List/create challenges, fetch details, record `attempts/`, manage `invites/`, and reveal post-pass `solution/`.
    - **`api/invites/[token]/`**: Validate and accept challenge invite links.
    - **`api/judge/`**: Server-side evaluation endpoint (Gemini API with deterministic local fallback).
    - **`api/mcp/`**: Remote MCP Streamable HTTP endpoint for AI agents (`get_challenge_format`, `create_challenge`, `list_my_challenges`).
- **`src/components/`**: Reusable UI and feature components.
  - **`components/challenges/`**: Challenge modals (such as `InviteModal.tsx`).
  - **`components/common/`**: Shared utility UI primitives (such as `SmartPopover.tsx`).
  - **`components/home/`**: Prompt wizard, challenge paste/ingestion box, validation feedback, local history drawer, and guide modals.
  - **`components/marketing/`**: Landing page sections (`HeroSection`, `TrackGrid`, `ValuePillars`, `StudioCodeBox`, etc.) and verification tests (`__tests__/`).
  - **`components/navigation/`**: Authenticated app navigation bar (`AppNav.tsx`).
  - **`components/result/`**: Evaluation verdict and feedback modal (`ResultModal.tsx`).
  - **`components/ui/`**: Base form/UI controls (such as `CustomSelect.tsx`).
  - **`components/workspace/`**: 3-column studio components (`WorkspaceLayout`, `WorkspaceHeader`, `TaskGuidePane`, `CodeEditor`, `FileList`, `SymbolOutline`, `taskPanelWidth`) and component tests (`__tests__/`).
- **`src/hooks/`**: Custom React hooks (`useWorkspaceFiles.ts` for file editing/dirty/reset state, `useAutoPosition.ts` for popover placement).
- **`src/lib/`**: Core business logic, parsers, evaluators, and integrations.
  - **`lib/challenges/`**: Challenge library helpers (`library.ts`, `prepare.ts`, `types.ts`) and built-in language challenge data in **`lib/challenges/data/`** (`golang.ts`, `php.ts`, `python.ts`, `rust.ts`, `typescript.ts`).
  - **`lib/judge/`**: AI judge prompt builder (`judge-prompt.ts`), response parser (`judge-parser.ts`), offline deterministic evaluator (`local-evaluator.ts`), and tests (`__tests__/`).
  - **`lib/parser/`**: Tagged challenge block parser (`challenge-parser.ts`), validator (`challenge-validator.ts`), and tests (`__tests__/`).
  - **`lib/prompts/`**: Master prompt templates for external AI challenge generation (`master-prompt.ts`).
  - **`lib/storage/`**: Browser `localStorage` challenge history persistence (`history.ts`).
  - **`lib/supabase/`**: Supabase client factories (`client.ts`, `server.ts`, `admin.ts`, `proxy.ts` for session/route gating).
  - **`lib/types/`**: Canonical TypeScript interfaces for challenges (`challenge.ts`).
  - Root files in `src/lib/`: `agent-keys.ts`, `env.ts`, `errors.ts`, `sample-challenges.ts`, `utils.ts`.
- **`src/types/`**: Re-exports challenge types from `src/lib/types/challenge.ts`.
- **`src/__tests__/`**: Cross-cutting integration and verification test scripts (`agent-mcp.test.ts`, `challenge-invites.test.ts`, `challenge-type-levels.test.ts`, `e2e-workflow.test.ts`, `error-handling.test.ts`, `verify-web-quality-audit.ts`).

### Database, Assets & Documentation Folders
- **`supabase/`**: Supabase configuration and database assets.
  - **`supabase/migrations/`**: Ordered PostgreSQL SQL migrations (challenge library, invitations, agent API keys, RLS policy fixes).
  - **`supabase/templates/`**: HTML email templates for signup confirmation, invites, magic links, email changes, and password resets.
- **`public/`**: Static assets served directly by Next.js (icons, logos, SVG assets).
  - **`public/images/`**: Landing page and branding raster images (`hero-main.png`, `hero-climber.png`, `coder-keycap.png`, `taking-control.png`, logos).
- **`docs/`**: Architecture and feature documentation (`task-format-comparison.md`).
  - **`docs/superpowers/plans/`**: Step-by-step implementation plans for landing page iterations and challenge invitations.
  - **`docs/superpowers/specs/`**: Design specifications corresponding to those feature plans.
- **`tasks/`**: High-level project plan (`plan.md`) and execution checklist (`todo.md`).
- **`audit/`**: Production readiness audit artifacts (`REPORT.md`, `system-map.md`, `entity-matrix.md`, `findings.md`).
- **`review/`**: Domain-by-domain code and security review tracking (`00-stack-profile.md`, `01-review-map.md`, `FIX-LOG.md`, `STATUS.md`).
  - **`review/domains/01-auth-security/`**: Checklist and audit report for authentication and Supabase security.

### Editor / Workflow Tooling Folders
- **`.superpowers/`**: Superpowers SDD workflow tracking (`sdd/2026-10-31-landing-page-1-practice-loop/` plan pointer and progress ledger).
- **`.freebuff/`**: Local Freebuff tool project identifier metadata (`project-id`).
- **`.openidea/`**: Local IDE changelist tracking (`changelists.json`, `.gitignore`).
- **Standard generated/VCS folders (ignored by git):** `.git/` (Git history), `.next/` (Next.js build/dev cache), `node_modules/` (installed npm packages).
