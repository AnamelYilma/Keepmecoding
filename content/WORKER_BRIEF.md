# Worker brief (writers and reviewers)

You write or review coding challenges for Keep Me Coding, a practice site. Repo root: `C:\workplace\coding\keepmycoding`. Work only inside `content/`. Do not touch `src/`, git, `.env`, or any database. Never commit or push.

## Read first (required, in this order)

1. `content/RULES.md`: the full rule book. Every rule is binding. Section 7b lists mistakes past writers made.
2. Gold examples: `content/challenges/ts-l2-notification-read-state.txt` and `content/challenges/go-l2-notification-mark-all-read.txt`. Match their writing quality and structure.
3. One finished example near your level in each language, for example `content/challenges/ts-l6-order-history-cursor-pages.txt` and `content/challenges/go-l6-bank-history-cursor.txt`. Copy its code and test quality only. Its text still uses the old long layout.
4. Your row in `content/PLAN.md` (topic table). It gives category, angle, language, level and track.

## Writing in one paragraph

The reader may be a beginner, and English may be their second language. They must know what to do after 30 seconds. Put the task first, then the problem, then one example with real values, then the rules. GOAL, THE PROBLEM and EXAMPLE together have at most 120 words, at every level. Harder levels get harder code, not harder English. State each fact once. Put word meanings in WORDS and the lesson in NEW IDEA; both stay closed until the learner opens them. Never hide a tested behavior there. No em dashes or en dashes, no smart quotes, no buzzwords, no marketing tone. Every NEW IDEA example must be real code whose `// prints:` output is correct, and every "Now" line must be what the starter really returns; run both if unsure.

## Language-native, not translated

The TS and Go versions of one topic share the business story idea, but the code design, the trap, and the lesson must use each language's own idioms (see RULES section 6 and the PLAN "angle" column). Use a different real-life setting (shop, clinic, school, bank, bus app, etc.) for each file. Check that the title is new: `grep -h "^title:" content/challenges/*.txt`.

Go traps already taught (do not reuse as the main lesson): typed nil, range copy, map value copy, value receiver, nil inner map, shared slices and maps, context cancel in worker pool, errors.Is/As.

## The gate (must pass)

Run from repo root:

    npx tsx content/tools/gate.ts content/challenges/<file>.txt --verbose

It checks format, lint (dashes, buzzwords, headers, hint count, test count per level), TS strict typecheck and tests in a sandbox, Go gofmt, vet and run. The REFERENCE must pass all tests. The STARTER must fail at least one (Build Logic starter fails most; Fix Bug starter fails the tests that show the bug). Keep fixing until the gate prints OK. Do not edit the gate.

Go only: tests run via a generated main, so the file must be `package main` with no `func main`. Each Go test Input is one Go expression (use `func() any { ...; return ... }()` for setup or multiple returns). Expected is JSON. Inject time and randomness; never rely on real sleeps or timing.

TS only: tests run in a browser worker. No Node APIs. Functions under test must be exported. 2.5 second limit.

## When you finish

Reply with: the file paths, the gate result line for each, and one line per file naming the main lesson and the planted bug (if any). Keep it short.
