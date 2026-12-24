# Handoff: Backend Challenge Content (TypeScript + Go)

Status updated 2026-12-24. New backend content and legacy TS/Go upgrades are in place in the repo. Short-layout text rewrites are still pending for most files (see `content/REWRITE_PROMPT.md`).

## What is done

- **New challenges:** 92 files in `content/challenges/` (45 TS, 47 Go), covering all 48 topics in `content/PLAN.md`:
  - most topics have a TS file and a Go file;
  - 10a is TS only, and 5a, 15a and 21b are Go only;
  - 2 gold examples use the short `THE PROBLEM:` layout; the other 90 files still use the older long layout.
  - Each file was written by one agent and fixed by a separate reviewer agent. Every file passes the gate.
- **Old built-ins rewritten:** the 12 TS and 12 Go built-ins in `content/legacy/` are already swapped into `src/lib/challenges/data/typescript.ts` and `golang.ts`.
  - Ids, signatures and array order are kept.
  - Tracks and types are fixed, and type now uses the `CHALLENGE_TYPES` names (`Build Logic`, `Fix Bug`). Both files include `summary:` fields.
  - The id `go-l4-field-validator-touched` was renamed to `go-l4-retry-backoff`.
  - `npm test` and `tsc --noEmit` pass.
- **All 60 legacy files exported:** `content/legacy/` now holds 12 files each for TypeScript, Go, Python, PHP, and Rust (60 total). All 60 still use the older layout (no `THE PROBLEM:` section yet).
- **One test change:** `src/__tests__/e2e-workflow.test.ts`. The dirty-state check used `replace('>=', '<=')` on the first sample's starter. The new starter has no `>=`, so it now appends a comment instead.
- **Tools:**
  - `content/tools/gate.ts`: the QA gate. It does format, lint, strict TS typecheck, and runs the tests in a sandbox. For Go it runs gofmt, vet and run. The reference must pass and the starter must fail.
  - `content/tools/push.ts`: the database push. It is dry run by default (see below).
  - `content/tools/swap-legacy.ts`: copies `content/legacy/*.txt` into the built-in data files for all 5 languages (text-only swap for Python, Rust, and PHP).
- **Rules and briefs:** `content/RULES.md`, `content/WORKER_BRIEF.md`, `content/LEGACY_BRIEF.md`, and `content/REWRITE_PROMPT.md`.

## The one step left: push to the database

1. Get the Supabase **pooler** connection string from the Supabase dashboard, under Project Settings, Database, Connection string, Transaction or Session pooler. The direct `db.<ref>.supabase.co` host did not resolve from this machine.
2. Get the owner user id: the uuid of the account that should own the public challenges.
3. Dry run first. It compares with existing titles and writes nothing:

       DATABASE_URL="<pooler url>" OWNER_ID="<uuid>" npx tsx content/tools/push.ts

4. If the list looks right, write:

       DATABASE_URL="<pooler url>" OWNER_ID="<uuid>" npx tsx content/tools/push.ts --apply

   It inserts each challenge as `public` into `public.challenges`, and the reference into `public.challenge_solutions`. Everything goes in one transaction. Titles the owner already has are skipped, so a rerun is safe.
5. Commit `content/`, the two data files and the test change when you are happy with them.

## Known limits

- **The site runs Go in the browser.** The Run button uses the real Go compiler built as WebAssembly (`scripts/build-go-runner.mjs`, standard library only). Rust, PHP and Python have no Run button, only the AI judge.
- **No race detector:** `go run -race` needs gcc, which is not installed. Concurrency lessons were designed so that deterministic tests catch every planted bug. Data-race-only bugs were removed.
- **Merged editable files:** 8 old built-ins had 2 editable files. They now have 1, because the gate requires exactly one:
  - ts and go `l6-rbac-route-guard`
  - ts and go `l6-optimistic-lock-store`
  - ts and go `l10-idempotent-webhook-dispatcher`
  - ts and go `l10-distributed-sliding-window-limiter`

  Saved user code for the dropped second file is not migrated.
- **Short-layout text rewrites pending:** 90 of 92 files in `content/challenges/` and all 60 files in `content/legacy/` still await the short `THE PROBLEM:` explanation rewrite described in `content/REWRITE_PROMPT.md`.
- **Python, PHP, and Rust built-ins:** `src/lib/challenges/data/{python,php,rust}.ts` still use the old type names (`Build Feature`, `Security Hardening`) and have no `summary:` field yet.
- **Create page:** `ChallengeCreatorPage.tsx` still offers the old type names `Build Feature` and `Security Hardening`.
