# Rewrite old challenge explanations

You were given one pack number from 1 to 6. Six AIs work at the same time, so never edit a file outside your pack.

Your job: replace the old long explanation with the new short one. Change the text only, never the code.

## Your files

Your list is `content/packs/pack-N.txt`, where N is your pack number. Do them in that order. No file is in two packs. If you were given a list of file names instead, do only those.

## Read first

1. `content/RULES.md`, sections 2, 3 and 4. This is the explanation guide. Follow it exactly.
2. `content/challenges/go-l2-notification-mark-all-read.txt` and `content/challenges/ts-l2-notification-read-state.txt`. These are finished examples. Copy their style, not their topic.
3. Before any `content/legacy/` file: "Text-only rewrites" in `content/LEGACY_BRIEF.md`.

## Before you start

- Check that you are on your own branch in your own worktree. If you are on `master`, stop and tell the user.
- If `node_modules` is missing, run `npm install`.
- Do not ask for or use any `.env` file. Do not touch the database.

## Work without stopping

1. Do every file in your pack. Do not stop for approval and do not ask for "next".
2. Read the guide once. Then work on 5 files at a time.
3. After each 5 files, run `npx tsx content/tools/check-rewrites.ts <those 5 files>`. Fix every `FIX` line, then commit those files on your own branch and go on.
4. If one file is still not good after 3 tries, restore its old version, put it in your report, and go on.
5. At the end, run `npx tsx content/tools/check-rewrites.ts N` for your whole pack. You are finished only when it says all files are good, except those you reported.
6. Never push. Never commit or merge into `master`.

## Steps for each file

1. Read the whole file: old text, code, tests and reference.
2. Run `npx tsx content/tools/gate.ts <file> --verbose`. For Go and TypeScript it shows what the starter code really returns. Take the "Now" line from a failing starter test. Never guess it. Python, Rust and PHP are not run, so work it out from the starter code.
3. Replace only the text between `---TASK---` and the next `---` tag. You may also fix the `summary:` line, or add it if it is missing.
4. Keep the title, type, track, code, tests and reference exactly the same.
5. Compare the text with every test. Each tested behavior must be visible in GOAL, EXAMPLE or RULES. Never say how to code the fix. GOAL names only functions that are really broken or unfinished.
6. The NEW IDEA code must solve a different toy problem. No line may be the same, or almost the same, as a line in the reference. Run every NEW IDEA example if its language is installed, and check the printed result. If you cannot run it, say so in your report.
7. Run the gate again until it says `OK`, with no "Old long layout" warning.
8. Run `git diff <file>`. If anything changed outside the task text and the `summary:` line, restore that part.
9. Ask yourself: after 30 seconds, can a beginner say what to do, where to do it, and what the result should be? If not, rewrite.

If the old text, code and tests disagree, do not change the code. Put it in your report.

## Same challenge in other languages

Many `content/legacy/` files are the same challenge in Go, TypeScript, Python, Rust and PHP. Do them one after another. The GOAL, PROBLEM and RULES can be almost the same, but check the names, values and "Now" line against each file's own code.

## Report

One short report at the end: files good out of the total, files you could not finish and why, NEW IDEA examples you could not run, and places where the old text, code and tests disagree.
