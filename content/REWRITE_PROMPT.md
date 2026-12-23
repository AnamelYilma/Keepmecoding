# Rewrite old challenge explanations

You were given one group number. Several AIs work at the same time, so never edit a file outside your group.

Your job: replace the old long explanation with the new short one. Change the text only, never the code.

## Groups

| Group | content/challenges/ | content/legacy/ (do these after) |
|---|---|---|
| 1 | `go-l6-*` to `go-l9-*`, `ts-l7-*` to `ts-l9-*` | `rust-*`, `php-*` |
| 2 | `go-l3-*` to `go-l5-*`, `ts-l3-*` | `go-*`, `py-*` |
| 3 | `ts-l4-*` to `ts-l6-*` | `ts-*` |

A file is old if its task has no `THE PROBLEM:` section. Skip files that already have it.

## Read first

1. `content/RULES.md`, sections 2, 3 and 4. This is the explanation guide. Follow it exactly.
2. `content/challenges/go-l2-notification-mark-all-read.txt` and `content/challenges/ts-l2-notification-read-state.txt`. These are finished examples. Copy their style, not their topic.
3. Before any `content/legacy/` file: "Text-only rewrites" in `content/LEGACY_BRIEF.md`.

## Before you start

- Check that you are on your own branch in your own worktree. If you are on `master`, stop and tell the user.
- If `node_modules` is missing, run `npm install`.
- Do not ask for or use any `.env` file. Do not touch the database.

## Rounds

1. Trial: rewrite 3 old files from your group, then stop and report.
2. When the user says "next": commit the approved files, rewrite the next 10, then stop and report.
3. When the user says "push": commit the approved files and push your own branch only. Never push or merge into `master`.

## Steps for each file

1. Read the whole file: old text, code, tests and reference.
2. Run `npx tsx content/tools/gate.ts <file> --verbose`. For Go and TypeScript it shows what the starter code really returns. Take the "Now" line from a failing starter test. Never guess it. Python, Rust and PHP are not run, so work it out from the starter code.
3. Replace only the text between `---TASK---` and the next `---` tag. You may also fix the `summary:` line, or add it if it is missing.
4. Keep the title, type, track, code, tests and reference exactly the same.
5. Compare the text with every test. Each tested behavior must be visible in GOAL, EXAMPLE or RULES. Never say how to code the fix.
6. Run every NEW IDEA example if its language is installed, and check the printed result. If you cannot run it, say so in your report.
7. Run the gate again until it says `OK`, with no "Old long layout" warning.
8. Run `git diff <file>`. If anything changed outside the task text and the `summary:` line, restore that part.
9. Ask yourself: after 30 seconds, can a beginner say what to do, where to do it, and what the result should be? If not, rewrite.

If the old text, code and tests disagree, do not change the code. Put it in your report.

## Report

For each file: name, gate result, old and new word count of the task, and any problem. Then the minutes the round took and how many old files are left in your group.
