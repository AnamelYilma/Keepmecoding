# Keep Me Coding Challenge Writing Rules

Every writer and reviewer agent reads this file fully before writing anything.
Gold examples (read both before you start, copy their quality, not their topic):
- `content/challenges/ts-l2-notification-read-state.txt`
- `content/challenges/go-l2-notification-mark-all-read.txt`

## 1. Who reads our challenges

- A developer who is learning. Often English is their second language.
- Sometimes the person is not deeply technical yet. They must still understand, from the text alone:
  1. what real product problem this is,
  2. what logic we want (the rules, in plain words),
  3. what part they must own and write themselves,
  4. what small idea they must learn first, and
  5. how to think when they are stuck.
- If a smart 16 year old who knows basic programming cannot follow the text, rewrite it.

## 2. The problem we are fixing

Old challenges had a good structure, but the sentences inside were weak:
- They sounded like a spec written for experts. Long noun piles, no story, no "why".
- Tips were not real guidance. They gave the answer or said nothing useful.
- "Learn" sections sent people to search links instead of teaching.

### BAD (old style, never write like this)

    GOAL:
    Implement a defensive token expiration guard that validates Unix epoch timestamps, rejects non-positive or invalid inputs, and respects an optional clock-skew tolerance.

    IF STUCK: LEARN THESE TOPICS & SYNTAX:
    - Concept: Unix epoch timestamps (Search: "jwt expiration timestamp clock skew")

    PRACTICAL TIPS & WATCHOUTS:
    - Tip: If tokenExpSec is 0 or negative, treat it as expired (return true).

    HOW TO APPROACH THIS:
    1. Calculate the effective cutoff timestamp by subtracting clockSkewSec from currentTimestampSec.

Why it is bad:
- One 30-word sentence with 6 technical words and no meaning given for any of them.
- "Search:" links. The page must teach everything itself.
- The tip and the approach step are the answer. Nothing is left to think about.

### GOOD (write like this)

    GOAL:
    - Write isTokenExpired in src/token.ts. It answers one question: is this login ticket too old to use?

    EXAMPLE:
    - Input: tokenExpSec is 100 and currentTimestampSec is 130. clockSkewSec, the extra time we allow, is 10.
    - Expected: true
    - Why: the ticket ended at 100. Even with 10 extra seconds, 130 is too late.

    RULES:
    - A ticket with expiry 0 or less is broken. Treat it as expired, so it never opens the door.

Why it is good:
- The task comes first, in one short sentence.
- Real numbers show the rule before any rule is stated.
- Nothing tells the learner how to write the code.

### The second problem: too long

Challenges written with the old 11-section layout had a median of 869 words. Learners read 538 of them before they saw where to work. Short sentences do not help when there are too many of them. Use the short layout in section 4.

## 3. Writing rules (all sections)

- Short sentences. Aim for 8 to 18 words. Never more than 30.
- A higher level makes the code harder, never the English.
- State each fact once. Use the same name for the same thing every time.
- Plain common words: "check", "keep", "drop", "send back", not "leverage", "facilitate", "robust".
- Give every technical or business word a 1-line meaning in WORDS: "idempotency key = a unique id the client sends so the server can spot a repeat".
- No tables, checkboxes, bold text or links. The task panel cannot show them.
- Every content line starts with "- " or "1. ". Example code is indented by exactly 4 spaces. No other line shapes.
- Never start a non-header line with a word followed by a colon, except inside "- " bullets.
- No em dash or en dash characters. No smart quotes. Plain ASCII only.
- Banned words: supercharge, next-gen, seamless, revolutionary, unleash, elevate, game-changer, cutting-edge, robust, leverage, delve, empower, harness, blazing, world-class, synergy, paradigm, effortless.
- Only obviously fake secrets: `test_secret_123`, `whsec_test_fake`. Never anything that looks real.
- Real domains people know: a shop, a bank app, a bus ticket app, a clinic booking page, a food delivery app, a school portal.

## 4. Section by section

Every level uses these headers in this exact order:
GOAL, THE PROBLEM, EXAMPLE, RULES, NEW IDEA, WORDS, HINTS

NEW IDEA and WORDS are optional. The task panel shows GOAL, THE PROBLEM, EXAMPLE and RULES. It keeps NEW IDEA, WORDS and each hint closed until the learner opens them.

GOAL, THE PROBLEM and EXAMPLE together: at most 120 words. The gate fails a longer text.

What each section must do:

- GOAL: 1 to 3 lines. Start with the action. Name the function and the file to edit. Say what result it must give.
- THE PROBLEM: 2 to 3 lines. Who uses this in real life, and what goes wrong or is missing for them now. Leave out details the task does not need.
- EXAMPLE: one small case from this challenge with real values. "- Input:" uses the real names from the code. "- Now:" is what the starter code really returns (needed for Fix Bug; run the starter, never guess). "- Expected:" is the exact correct result. "- Why:" is one short sentence.
- RULES: one line per rule that GOAL and EXAMPLE do not already show, with a short reason when it helps. Include limits, exact boundaries, empty input, bad input and what must not change. Harder levels may have more rules.
- NEW IDEA: the one code idea most likely new at this level. Write it in this order: "- Old way:", "- Its problem:", "- The idea:", "- How it works:", then a tiny complete example on a DIFFERENT toy problem, 4-space indented, with "// prints: ..." showing the output. Leave the section out if nothing is new.
- WORDS: "- word = plain meaning", one line per technical or business word used in the task.
- HINTS: exactly 3 lines, "- Hint 1: ...", "- Hint 2: ...", "- Hint 3: ...". 1 = where to look. 2 = the missing idea. 3 = the order of the steps, but not the code.

Two rules that must never break:
- Every behavior the tests check is visible in GOAL, EXAMPLE or RULES. A closed section never holds a requirement.
- The text says WHAT must happen, never HOW. No operator, formula or line to change.

The 30-second check: after 30 seconds, can a beginner say what to do, where to do it, and what the result should be? If not, rewrite.

## 5. Technical format

Read `src/lib/prompts/master-prompt.ts` once for the official tag format. Our extra rules:

METADATA must have: track, level, type, topic, title, summary, editableLanguage, editableFiles.
- type is exactly one of: Fix Bug, Build Logic, Code Review, Refactor, Find Bug, Edge Cases.
- topic = the section name from `Better Topic.md` in short form, e.g. "HTTP & API", "Payments", "Caching".
- title: 3 to 8 words, plain, says what you build. No hype.
- summary: one or two plain sentences (40 to 300 chars) that a non-technical person understands.

Files:
- Exactly 1 editable code file. 0 to 3 read-only files `(readonly)` for types, fakes, or helpers.
- No markdown fences inside FILE blocks.
- REFERENCE = the COMPLETE final content of the editable file (the gate swaps it in and runs the tests). Not a diff.
- Starter must compile and must fail the tests the task is about. Starter is not empty: it has the real signatures, types, and for Fix Bug / Refactor the realistic buggy code.

Size by level (lines the learner writes or changes):
- 1-2: 1 function, 5 to 15 lines, 2 to 3 tests.
- 3-5: 2 to 3 functions, 10 to 25 lines, 3 to 5 tests.
- 6-8: 4 to 5 functions or methods, 18 to 40 lines, 5 to 7 tests.
- 9-12: 6 to 8 functions or methods, 25 to 50 lines, 7 to 10 tests.

### TypeScript tests
- Tests run in a sandbox: no network, no Node APIs (no fs, no crypto module, no Buffer), 2.5 s limit. Date, Map, Set, Promise, TextEncoder, Uint8Array, btoa, atob are fine.
- Everything the tests call must be `export`ed from a project file. Exports from all files are in scope.
- Input is ONE line. Several statements are fine, separated by "; ". The last statement is the value checked.
- Async: the value may be a Promise. Write `(async () => { ...; return x })()`.
- Expected is JSON (preferred) or a JS literal. Results are compared deeply after JSON round trip.
- A thrown error = FAIL. Error cases return values like `{ ok: false, code: "not_found" }`.
- Use injected time: pass `now` as a number argument, or a clock function. Never `Date.now()` inside logic under test.
- Use injected randomness when needed: pass `random: () => number`.
- Strict TypeScript: no `any`, no implicit any, no unused `@ts-ignore`. The gate type-checks starter and reference with `strict`.

### Go tests
- Go does not run on our site. Our gate proves it offline with Go 1.27. The site shows the code and AI judges it, so the Go must be clean and idiomatic.
- All files are `package main`. No `func main` (the gate adds its own).
- Input is ONE line and must be ONE Go expression of a single value. For multiple return values or setup, use a func literal:
  `func() any { s := NewStore(); _, err := s.Get("x"); return err != nil }()`
- Expected is JSON. The gate does json.Marshal(result) and compares deeply. Use `[]any{...}` or `map[string]any{...}` to return several facts. Structs marshal using their json tags. Error values marshal as `{}`, so return `err != nil` or `errors.Is(err, ErrX)` or `err.Error()`.
- Expected must not contain a backtick.
- Time: inject it (`now time.Time` param or `Clock func() time.Time` field). A read-only helper like `at(sec int) time.Time` in a types file is fine.
- The gate runs gofmt -l, go vet, and the tests. Use tabs, gofmt style.
- Go idioms we expect: errors as values with sentinel errors (`var ErrNotFound = errors.New(...)`) and `errors.Is`, small interfaces, struct methods, `sync.Mutex` for shared state, channels and `sync.WaitGroup` for workers, `context.Context` for cancellation and request values, table-friendly APIs. No panics for normal flow.

## 6. Language-native design (not translation)

- TS and Go versions of the same idea are two different challenges. Each one teaches what is natural in its language.
- They may differ in: type of challenge (Build vs Fix Bug), API shape, the bug, the trap, the NEW IDEA idea.
- TS strengths: discriminated unions and exhaustive checks, immutability with spread, async/await and Promise ordering, closures, mapped types, generics.
- Go strengths: errors.Is/As, interfaces for injection, slices and their shared backing arrays, maps and nil maps, pointer vs value receivers, goroutines, channels, select, mutex, context, defer, io.Reader/Writer, encoding/json tags.
- Never put browser or DOM ideas in Go.
- Do not copy sentences between the TS and Go versions. Write each story fresh. Different product is fine.

## 7. Quality bar (self check before you finish)

1. Teachable: one clear core idea. The trap is real, and RULES or EXAMPLE states the behavior it breaks.
2. Real story: a real production situation with a real cost when it fails.
3. Starter fails, reference passes (the gate proves this). Never a one-character fix.
4. Tests: in the level band, cover happy path, exact boundary, empty or bad input, and the trap.
5. Idiomatic code: strict TS, gofmt + vet clean Go, good names, short functions, comments only where the why is not obvious.
6. Writing: every rule in section 3. Read your TASK once as a beginner. Fix any sentence you had to read twice.
7. No spoilers: TASK and HINTS never contain the solution code or the exact fix line.

## 7b. Lessons from review (mistakes writers made, do not repeat)

- Overloaded scope. Fix Bug challenges had 4 to 6 separate bugs at level 3 or 4. Limits: levels 1-2 one bug, levels 3-5 at most 2 bugs, levels 6-8 at most 3, levels 9-12 at most 4. Build challenges: one core idea plus its edge cases, not a list of unrelated rules.
- Wrong "// prints:" output in NEW IDEA. Run every NEW IDEA example for real before you finish (TS: save it to a scratch .ts file in your temp folder and run `npx tsx`; Go: put it in a temp dir with `package main` and a `func main`, run `go run .`). Delete the scratch files after.
- Hints that hand over the fix line. Hint 3 shows the order of steps, never the code or the exact operator to change.
- Jargon without meaning ("unit of work", "commit", "panic", "Bearer"). Give a 1-line meaning the first time.
- Test helpers that behave differently in the gate and the browser. Keep async tests simple: one awaited value, no timing tricks.

## 8. Process for one challenge

1. Write the file to `content/challenges/<id>.txt`. id pattern: `ts-l<level>-<slug>` or `go-l<level>-<slug>`.
2. Run: `npx tsx content/tools/gate.ts content/challenges/<id>.txt` (add `--verbose` to see every test result).
3. Fix every `[error]`. Fix `[warn]` lines too unless there is a clear reason.
4. Re-run until `OK`. Then do the section 7 self check and improve the text.
5. Never edit anything outside `content/challenges/` (writers) or `content/legacy/` (legacy writers). Never edit `content/tools/`, `src/`, or other agents' files.
