# Legacy rewrite brief

You rewrite old built-in challenges into the new format. Read `content/WORKER_BRIEF.md` first and follow all of it (rules, gold examples, the gate). This file adds the legacy rules.

## Source

The old challenges live in `src/lib/challenges/data/typescript.ts` (array `TYPESCRIPT_CHALLENGES`) and `src/lib/challenges/data/golang.ts`. Each entry has `id`, `label`, `track`, `level`, `type`, `language`, and `raw` (a template string with the old challenge text). Find your entries by `id`. Do NOT edit these data files. Only write new files.

## Output

Write each rewrite to `content/legacy/<id>.txt` (for example `content/legacy/ts-l1-expiry-guard.txt`), in the same tagged format as `content/challenges/`. Exception: write `go-l4-field-validator-touched` as `content/legacy/go-l4-retry-backoff.txt`.

## Keep (do not change)

- The concept and the level.
- Every exported function, type and method name and signature that tests call (saved user attempts depend on them).
- Editable file names if possible.

## Change

- All task text into the new layout and writing quality (RULES.md). Remove `IF STUCK`, `PRACTICAL TIPS`, search links.
- `track:` to the corrected track in the table below.
- `type:` to one value from CHALLENGE_TYPES (Build Logic, Fix Bug, Code Review, Refactor, Find Bug, Edge Cases, Explain & Analyze). Old "Build Feature" usually becomes Build Logic; "Security Hardening" usually Fix Bug or Build Logic.
- Add `title:` and a 40+ char `summary:` in METADATA.
- Tests: fill the level band (L1-2: 2-3, L3-5: 3-5, L6-8: 5-7, L9-12: 7-10) and cover the edge cases the task names. Do not carry spoilers (exact formulas, operators) into RULES or HINTS.
- Go: make sure it compiles and passes the gate (old Go was never compiled). Go Expected must be JSON (the gate marshals the result), not Go struct literals.
- Track must be 1 to 9 (a repo test requires built-in tracks below 10).

| id (ts- and go-) | level | correct track |
|---|---|---|
| l1-expiry-guard | 1 | 1 |
| l1-input-sanitizer | 1 | 7 |
| l3-bearer-auth | 3 | 1 |
| l3-ttl-cache | 3 | 6 |
| l3-pagination-bounds | 3 | 6 |
| l4-timing-safe-compare | 4 | 7 |
| l4-token-bucket | 4 | 7 |
| ts-l4-field-validator-touched | 4 | 3 |
| go-l4-field-validator-touched (becomes go-l4-retry-backoff, content is retry backoff) | 4 | 8 |
| l6-rbac-route-guard | 6 | 1 |
| l6-optimistic-lock-store | 6 | 6 |
| l10-idempotent-webhook-dispatcher | 10 | 8 |
| l10-distributed-sliding-window-limiter | 10 | 7 |

## Finish

Run `npx tsx content/tools/gate.ts content/legacy/<file>.txt --verbose` until OK for each file. Report per file: path, gate line, what you kept (signature), and what you changed (type, track, tests added).

## Text-only rewrites (all languages)

`content/legacy/` holds all 60 built-in challenges: Go, TypeScript, Python, Rust and PHP. When the job is only to shorten the explanation, this section wins over the rules above:

- Replace only the text between `---TASK---` and the next `---` tag. You may also fix or add the `summary:` line in METADATA (Python, Rust and PHP have none yet).
- Keep the title, type, track, code, tests and reference exactly as they are.
- The gate does not run Python, Rust or PHP code. Work out the "Now" line from the starter code, and check every tested behavior by hand.
- After approval, run `npx tsx content/tools/swap-legacy.ts`, then the same command with `--write`, to copy the text into the app. The live site changes on the next deploy.
