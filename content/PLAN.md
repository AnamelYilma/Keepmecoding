# Backend Challenge Content Plan (TypeScript + Go)

> **Status note (2026-12-24):** All 92 backend challenges are written in `content/challenges/` (45 TS, 47 Go), and the 12 TS + 12 Go built-in rewrites are swapped into `src/lib/challenges/data/{typescript,golang}.ts` (including renaming `go-l4-field-validator-touched` to `go-l4-retry-backoff`). `content/legacy/` now holds all 60 built-in files (including Python, PHP, and Rust) awaiting short-layout text rewrites. See `content/HANDOFF.md` and `content/REWRITE_PROMPT.md` for current next steps.

## Context

`Better Topic.md` lists 24 backend sections. We pick 2 codable ideas per section (48 ideas, no repeats), and build each as a teachable challenge in TypeScript, Go, or both. Each language gets its own idiomatic design, not a translation. This step is planning only. Generation (Haiku 5.5), review, fixing old challenges, and pushing to the database come later, in that order.

### Platform facts that shape every idea
- A challenge is tagged text: `METADATA, TASK, FILE, TESTS, REFERENCE` (+ optional `TEST_CODE`, `ANSWER_FILE`). Parser: `src/lib/parser/challenge-parser.ts`. Validator: `src/lib/parser/challenge-validator.ts`. Save checks: `src/lib/challenges/prepare.ts`.
- **TypeScript runs** in a browser Web Worker (`src/lib/runner/local-runner.ts`): no network, no DB, no Node APIs, 2.5 s limit. Functions under test must be `export`ed. `Expected` must be JSON or a literal. A throwing input counts as FAIL, so error cases return a value (e.g. `{ ok: false, code: "..." }`).
- **Go does not run** on the platform. It gets a static check plus AI judging. So Go quality must be proven offline in our pipeline (Go 1.27 is installed locally).
- Therefore every idea is the **pure core** of the backend feature: in-memory repo (Map / map), injected clock (`now` param), injected deps (interfaces / function params). No real DB, Redis, HTTP calls, or crypto libraries outside Go stdlib.
- Tracks used (from `TRACK_DEFINITIONS` in `src/lib/prompts/master-prompt.ts`): 1 auth, 5 business logic, 6 API & DB, 7 security, 8 distributed/workers, 9 tooling/parsers.
- Levels: 1-2 starter, 3-5 core, 6-8 advanced, 9-12 expert (`LEVEL_DEPTHS`). Level sets size and strictness, not topic.

## Topic picks (48 ideas, 2 per section)

Legend: **Both** = separate design per language. **Go** / **TS** = only that language, because the idea is native there.

| # | Section | Idea | Lang | Level | Track | Language-native angle |
|---|---|---|---|---|---|---|
| 1a | HTTP & API | Middleware chain (auth, logging, recover) | Both | 4 | 6 | Go: `func(http.Handler) http.Handler`. TS: Koa-style `compose(mw)(ctx, next)` with async order |
| 1b | HTTP & API | Request validation + consistent error envelope + status codes | Both | 3 | 6 | Go: typed errors + `errors.As` to status. TS: discriminated union `Result` |
| 2a | Data modeling | Transaction + rollback (unit of work over in-memory store) | Both | 6 | 6 | Go: `defer` rollback unless committed. TS: `try/finally` with snapshot restore |
| 2b | Data modeling | Fix N+1 with batched loader | Both | 7 | 6 | TS: DataLoader-style batching per microtask. Go: collect IDs, one `IN` fetch, map back in order |
| 3a | CRUD | Cursor pagination (opaque cursor, stable sort `created_at,id`) | Both | 6 | 6 | Go: `base64.RawURLEncoding` + struct. TS: `btoa` JSON cursor |
| 3b | CRUD | PATCH semantics: missing vs null vs value | Both | 4 | 6 | Go: pointer fields / `json.RawMessage` presence. TS: `undefined` vs `null`, `in` operator |
| 4a | Auth | Refresh token rotation + reuse detection (revoke family) | Both | 8 | 1 | Same logic, Go with mutex, TS with Map |
| 4b | Auth | Session store: sliding expiry, list devices, log out all | Both | 5 | 1 | Injected clock in both |
| 5a | Verification | Single-use token: random, stored hashed, expiry, verify once | Go | 6 | 1 | `crypto/rand`, `sha256`, `subtle.ConstantTimeCompare` |
| 5b | Verification | OTP resend cooldown + attempt limit | Both | 4 | 1 | State per user, injected clock |
| 6a | Authorization | Field-level access: hide fields per role in API output | Both | 4 | 1 | TS: `Pick`/mapped types + runtime filter. Go: struct to `map[string]any` by allowlist |
| 6b | Authorization | Tenant-scoped repository (no cross-tenant leak) | Both | 6 | 6 | Go: tenant ID in `context.Context`. TS: scoped repo factory closure |
| 7a | Account mgmt | Delete account with grace period, restore, purge | Both | 5 | 5 | State + clock |
| 7b | Account mgmt | Anonymize deleted users, keep references valid | Both | 4 | 5 | Pure transform, deterministic pseudonyms |
| 8a | Security | Brute-force lockout (per account + per IP) | Both | 6 | 7 | Injected clock, window counters |
| 8b | Security | Safe query builder (placeholders, ORDER BY allowlist) | Both | 7 | 7 | Go: `$1` args slice. TS: tagged template `` sql`...` `` |
| 9a | Files | Validate upload by magic bytes + size, not extension | Both | 3 | 7 | Go: `http.DetectContentType`, `io.LimitReader`. TS: `Uint8Array` signature table |
| 9b | Files | Chunked/resumable upload assembler (out of order, missing chunks) | Both | 6 | 9 | Go: `[]byte` + `bytes.Buffer`. TS: `Uint8Array` set |
| 10a | Jobs | Retry with exponential backoff + jitter + dead-letter | TS | 5 | 8 | Injected random + sleep. Go side is covered by the upgraded old Go backoff challenge |
| 10b | Jobs | Run multiple workers safely | Both | 7 | 8 | Go: worker pool with channels + `sync.WaitGroup`. TS: concurrency-limited promise pool |
| 11a | Notifications | Unread count, mark one / all read | Both | 2 | 5 | Starter level |
| 11b | Notifications | Channel routing by preferences + quiet hours + must-send security alerts | Both | 5 | 5 | Pure decision function |
| 12a | Real-time | Rooms + broadcast + unsubscribe | Both | 6 | 8 | Go: hub goroutine with `select` on register/unregister/broadcast. TS: typed event emitter rooms |
| 12b | Real-time | Message history replay after reconnect (Last-Event-ID) | Both | 5 | 8 | Ring buffer, return missed events or "too old, resync" |
| 13a | Payments | Idempotency key store (same body replay, diff body 422, in-flight 409) | Both | 7 | 5 | Go: mutex map. TS: Map of pending promises |
| 13b | Payments | Double-entry ledger transfer (integer minor units, balanced) | Both | 6 | 5 | Go: `int64` cents. TS: integer cents, teach float bug |
| 14a | Business logic | Order status state machine | Both | 3 | 5 | TS: discriminated union + `never` check. Go: typed const + transition map |
| 14b | Business logic | Available time slots + prevent double booking | Both | 6 | 5 | Interval overlap, UTC math |
| 15a | Webhooks | Verify webhook signature + timestamp tolerance | Go | 5 | 7 | `crypto/hmac`, `hmac.Equal` |
| 15b | External APIs | Circuit breaker (closed, open, half-open) | Both | 7 | 8 | Injected clock |
| 16a | Import | CSV import: per-row errors + duplicate detection | Both | 5 | 9 | Go: `encoding/csv`. TS: quoted-field parser |
| 16b | Export | Stream large export without loading all rows | Both | 6 | 9 | Go: `io.Writer` + `csv.Writer`. TS: async generator |
| 17a | Admin | Audit log entry: changed fields diff + secret redaction | Both | 4 | 5 | Pure diff |
| 17b | Admin | Feature flag % rollout with stable hashing | Both | 5 | 5 | Go: `hash/fnv`. TS: FNV-1a by hand |
| 18a | Caching | Cache-aside + TTL + invalidation + stampede guard | Both | 8 | 6 | Go: mutex + in-flight map (singleflight idea). TS: shared in-flight promise |
| 18b | Caching | ETag + conditional GET (304) | Both | 4 | 6 | Pure function |
| 19a | Testing | Refactor for testability: inject the external API | Both | 4 | 5 | Type Refactor. Go: interface. TS: function param |
| 19b | Testing | Race condition fix | Both | 7 | 8 | Go: data race on counter, `sync.Mutex`/`atomic`. TS: lost update across `await` (check-then-act) |
| 20a | Logging | Structured logging with request ID + redaction | Both | 5 | 9 | Go: `log/slog` + `ReplaceAttr` + context. TS: child logger with bound fields |
| 20b | Monitoring | Health check aggregator (healthy / degraded / down, per-check timeout) | Both | 4 | 8 | Go: goroutines + `context.WithTimeout`. TS: `Promise.race` timeout |
| 21a | Deployment | Env config loader, fail fast, never print secret values | Both | 3 | 9 | Go: `os.LookupEnv` style map input. TS: parse record |
| 21b | Operations | Graceful shutdown (stop accepting, drain, deadline) | Go | 8 | 8 | `signal.NotifyContext`, `Server.Shutdown`, `WaitGroup` |
| 22a | AI | Validate structured JSON output + one repair retry | Both | 5 | 5 | Go: `json.Unmarshal` + `DisallowUnknownFields`. TS: type guard |
| 22b | AI | Trim conversation history to token budget (keep system msg, drop oldest) | Both | 4 | 5 | Pure function |
| 23a | Scaling | Distributed lock with lease TTL + fencing token | Both | 9 | 8 | Fake store, clock |
| 23b | Scaling | Transactional outbox relay (at-least-once, mark sent) | Both | 8 | 8 | In-memory tables |
| 24a | System design | URL shortener core (base62, custom alias, expiry) | Both | 4 | 5 | Pure encode/decode + store |
| 24b | System design | News feed: merge followed users' timelines newest first, with cursor | Both | 7 | 5 | Go: `container/heap` k-way merge. TS: hand heap or merge of sorted arrays |

**Count:** 44 Both + 3 Go-only + 1 TS-only = 92 new challenges (45 TS + 47 Go).
**No-duplicate rule applied:**
- Inside new picks: webhook HMAC only in 15a. Request idempotency only in 13a. Backoff only in 10a (12b is replay, 15b is breaker).
- Against old built-ins: optimistic locking, RBAC route guard, token bucket, sliding window limiter, Go backoff already exist, so 2a, 6a, 24b were swapped and 10a is TS only. Old TTL cache (level 3 basics) and new 18a (level 8 stampede + invalidation) are kept as a deliberate easy-to-hard pair. Old pagination bounds parser and new 3a cursor pagination are complementary.
**Type mix target:** mostly Build Logic and Fix Bug, plus Refactor (19a), Edge Cases (e.g. 3b, 14b), Code Review / Find Bug for 2-3 advanced ones. Final type is set in each spec.

## Quality standard (every challenge)

1. **Teachable:** one clear concept. NEW IDEA teaches it on a different toy example. HINTS (3) go from nudge to near-answer without giving code of the solution.
2. **Real story:** a production situation, not a puzzle. No browser/DOM concepts in Go.
3. **Starter fails, reference passes:** starter compiles but fails at least half the tests. Never a 1-line fix.
4. **Tests:** count matches level band. Cover happy path, boundaries, and the trap the challenge is about. Errors return values, not throws.
5. **Idiomatic code:** TS strict types, unions, no `any`. Go: errors as values, small interfaces, `gofmt` clean, `go vet` clean, no panics for flow.
6. **Writing:** simple English for non-native readers, no em dashes, no buzzwords (`agent_learn.md`), every task line starts with `- ` or `1. `. Uses the current master-prompt layout (guided headers for levels 1-5, advanced headers for 6+).
7. **Secrets:** only obviously fake tokens (`consider.md`).

## Generation pipeline (later, with Haiku 5.5)

Each phase runs in a fresh agent context with only the files it needs, so one challenge never leaks into another.

1. **Spec (Opus, now-ish):** one short spec per challenge in `content/specs/<id>.md`: concept, story, level, track, type, language idioms to require, exact function signatures, list of test cases, the one misconception being taught. IDs follow existing style: `ts-l4-middleware-chain`, `go-l4-middleware-chain`.
2. **Draft (Haiku 5.5, one agent per challenge):** input = spec + rules sheet (condensed master-prompt rules + quality standard). Output = raw tagged text to `content/drafts/<id>.txt`. Batches of about 8.
3. **Automated gate (script, no AI):**
   - `validateRawChallenge` + `validateChallenge` + `prepareChallenge` checks.
   - TS: transpile and run reference against TESTS (all pass) and starter (some fail), using the same transpile + compare logic as `local-runner.ts`.
   - Go: write starter and reference into a temp module, generate a `main` that evaluates each `Input` and compares to `Expected`; `go build`, `go vet`, run. Reference all pass, starter some fail.
   - Lint: em dashes, buzzword list, test count vs level, LOC vs level, required task headers present.
   - Fail = back to Draft with the error report (max 2 retries, then flag for manual).
4. **Review (Opus or Sonnet, fresh context, rubric only):** score against the 7 quality points, check language-native design, check spoilers in hints. Output pass / fix list.
5. **Fix (Haiku, fresh context):** apply fix list, rerun gate.
6. **Human review:** you read final drafts. Nothing is pushed before this.

## Later phases (after generation is approved)

- **Fix existing challenges:** see the section below.
- **Push:** choose then between MCP `create_challenge` (private, 20/hour limit) or a seed script (`content/tools/push.ts`) / built-in data files. Web `POST /api/challenges` is live and enforces the same 20/hour creation limit in both app and database.
- Keep built-in tracks below 10 (`src/__tests__/production-bugs.test.ts` asserts this).

## Fix old challenges (12 TS + 12 Go built-ins)

Files: `src/lib/challenges/data/typescript.ts`, `src/lib/challenges/data/golang.ts`. Runs after new generation is reviewed, before any push.

### Inventory

| Old id (ts- / go-) | Level | Old track | Correct track | Action |
|---|---|---|---|---|
| l1-expiry-guard | 1 | 1 | 1 | Upgrade |
| l1-input-sanitizer | 1 | 1 | 7 | Upgrade + retrack |
| l3-bearer-auth | 3 | 1 | 1 | Upgrade |
| l3-ttl-cache | 3 | 2 (Frontend UI) | 6 | Upgrade + retrack |
| l3-pagination-bounds | 3 | 3 (Frontend forms) | 6 | Upgrade + retrack |
| l4-timing-safe-compare | 4 | 4 (Frontend state) | 7 | Upgrade + retrack |
| l4-token-bucket | 4 | 5 | 7 | Upgrade + retrack |
| ts-l4-field-validator-touched | 4 | 2 | 3 | Upgrade (TS only, frontend form state is fine in TS) |
| go-l4-field-validator-touched | 4 | 5 | 8 | Upgrade + **rename id** to `go-l4-retry-backoff` (content is backoff, id is a leftover). Becomes the Go half of new 10a |
| l6-rbac-route-guard | 6 | 1 | 1 | Upgrade |
| l6-optimistic-lock-store | 6 | 2 (Frontend UI) | 6 | Upgrade + retrack |
| l10-idempotent-webhook-dispatcher | 10 | 5 | 8 | Upgrade + retrack |
| l10-distributed-sliding-window-limiter | 10 | 5 | 7 | Upgrade + retrack |

### Problems found (sample: `ts-l1-expiry-guard`, `typescript.ts:7-90`)
1. Old layout: `IF STUCK` with search links, `PRACTICAL TIPS`, no `REAL-LIFE STORY`, `LEARN FIRST`, `HINTS`, `FINISH CHECKLIST`. All 12 Go entries have `IF STUCK` (e.g. `golang.ts:34`).
2. Spoilers: `HOW TO APPROACH THIS` and `Expected` behavior give the exact formula.
3. Thin tests: edge cases listed in the task (clock skew, `<= 0`, `NaN`) have no test. Only 3 tests.
4. Wrong tracks: several backend challenges sit on frontend tracks 2, 3, 4.
5. Type vocabulary: old data uses `Build Feature` / `Security Hardening` (also used by `ChallengeCreatorPage.tsx:29-32`), while `CHALLENGE_TYPES` in `master-prompt.ts:73` uses `Build Logic`, `Fix Bug`, etc. Pick one list before rewriting (decision for you).
6. Go challenges were never compiled by us; reference may not build.

### Rules for the rewrite
- Keep: `id` (except the one rename), concept, level, function names and signatures, array order (tests use `SAMPLE_CHALLENGES[0]`). Changing the signature would break saved user history and attempts.
- Change: task text to current layout, tests (fill level band, add the listed edge cases), track number, `label` text (`Track N (Level L) - Title (Lang)`), type name to the chosen list.
- Do not touch Python, PHP, Rust files now (TS + Go scope only). Note them for a later pass.

### Phases (each in its own fresh context)
1. **Audit (Opus, one agent per language file):** for each challenge, output a fix sheet to `content/legacy/<id>.fix.md`: what to keep, track/type change, missing tests, spoiler lines, Go build result. No edits.
2. **Rewrite (Haiku 5.5, one agent per challenge):** input = old raw text + its fix sheet + rules sheet. Output = new raw text to `content/legacy/<id>.txt`.
3. **Gate:** same automated gate as new challenges (TS run, Go build + vet + run, lint, starter fails / reference passes).
4. **Review (Opus/Sonnet fresh):** compare old vs new: signature unchanged, concept unchanged, quality rubric passes.
5. **Human review**, then one commit that swaps the `raw` strings and metadata in the two data files, plus the id rename. Run `npm test`.

## Verification

- Gate script passes for every challenge (TS run, Go build + vet + run).
- `npm test` passes after content is added.
- Spot check 3 challenges in the app: open in workspace, run TS tests, submit to judge.
