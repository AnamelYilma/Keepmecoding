# KeepCoding Challenge Writing Rules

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
    - Write isTokenExpired. It answers one question: is this login ticket too old to use?

    BUSINESS LOGIC:
    - A token with expiry 0 or less is broken. Treat it as expired. A broken ticket must never open the door.
    - Phone clocks can be a few seconds wrong. clockSkewSec gives a small grace time so honest users are not logged out early.

    HOW TO APPROACH THIS:
    1. First ask: can I trust this number at all? Deal with broken input before any math.
    2. Then find the latest moment this token is still allowed.

Why it is good:
- Short sentences. Each business word gets a plain meaning.
- Every rule says WHY it exists in the real world.
- The approach guides thinking, but the learner still writes the code.

## 3. Writing rules (all sections)

- Short sentences. Aim for 8 to 18 words. Never more than 30.
- Plain common words: "check", "keep", "drop", "send back", not "leverage", "facilitate", "robust".
- Give a 1-line meaning the first time you use a technical or business word: "idempotency key = a unique id the client sends so the server can spot a repeat".
- Show an example before or right after you state a rule.
- Every content line starts with "- " or "1. ". Example code is indented by exactly 4 spaces. No other line shapes.
- Never start a non-header line with a word followed by a colon, except inside "- " bullets.
- No em dash or en dash characters. No smart quotes. Plain ASCII only.
- Banned words: supercharge, next-gen, seamless, revolutionary, unleash, elevate, game-changer, cutting-edge, robust, leverage, delve, empower, harness, blazing, world-class, synergy, paradigm, effortless.
- Only obviously fake secrets: `test_secret_123`, `whsec_test_fake`. Never anything that looks real.
- Real domains people know: a shop, a bank app, a bus ticket app, a clinic booking page, a food delivery app, a school portal.

## 4. Section by section

Levels 1 to 5 use these headers in this exact order:
ACTION, REAL-LIFE STORY, GOAL, CURRENT VS EXPECTED BEHAVIOR, LEARN FIRST, BUSINESS LOGIC, WHERE TO WORK, HOW TO APPROACH THIS, EDGE CASES TO WATCH, FINISH CHECKLIST, HINTS

Levels 6 to 12 use these headers in this exact order:
ACTION, REAL-LIFE STORY, OBJECTIVE & ARCHITECTURAL CONTEXT, CURRENT VS EXPECTED BEHAVIOR, LEARN FIRST, BUSINESS LOGIC, TARGET BOUNDARY, FAILURE MODES & SYSTEM INVARIANTS, HOW TO APPROACH THIS, EDGE CASES & CONSTRAINTS, FINISH CHECKLIST, HINTS

What each section must do:

- ACTION: one of BUILD, FIX BUG, REFACTOR, FIND BUG, EDGE CASES.
- REAL-LIFE STORY: 2 to 4 lines. Who uses the product, what goes wrong for a real person if this code is wrong (lost money, double booking, leaked data, angry support emails). Then one "- word = meaning" line per business word.
- GOAL (or OBJECTIVE): 1 to 2 short lines. Name the function(s). Say the one question the code answers.
- CURRENT VS EXPECTED BEHAVIOR: "- Current:" what is wrong or missing, seen from the user side. "- Expected:" the correct behavior in plain words, without code.
- LEARN FIRST: teach the 1 or 2 code ideas this task needs that are new at this level. Format: "- Idea = 1-line meaning", then a tiny complete example on a DIFFERENT toy problem (not this domain, not the answer), 4-space indented, with "// prints: ..." showing output. For levels 6+ teach at most 1 idea, or write "- Nothing new here. You already know every tool this task needs." if nothing is new. This section is where the learner finds out "what should I learn". Make it really teach.
- BUSINESS LOGIC: one rule per line: the rule, then WHY in the real world. This is the heart of the challenge. A non-technical reader should understand every rule.
- WHERE TO WORK / TARGET BOUNDARY: "- Edit: file, function names." and "- Reference: file, what it holds, do not change it." This is "what you own".
- FAILURE MODES & SYSTEM INVARIANTS (6+): what must always stay true (balance never negative, a seat is sold once). Plain sentences.
- HOW TO APPROACH THIS: 3 to 5 numbered steps that show how a senior developer THINKS: what to check first, what question to ask, what order. Never write the solution line by line. Never write code here.
- EDGE CASES: input -> output lines. Cover the boundary (exactly equal), empty input, bad input, and the main trap.
- FINISH CHECKLIST: one line per function: name, what it returns, which tests check it.
- HINTS: exactly 3 lines, "- Hint 1: ...", "- Hint 2: ...", "- Hint 3: ...". 1 = where to look. 2 = the missing idea. 3 = the shape of the code (order of steps) but not the code. A real tip that unblocks a stuck person, not a restatement of the goal.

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
- They may differ in: type of challenge (Build vs Fix Bug), API shape, the bug, the trap, the LEARN FIRST idea.
- TS strengths: discriminated unions and exhaustive checks, immutability with spread, async/await and Promise ordering, closures, mapped types, generics.
- Go strengths: errors.Is/As, interfaces for injection, slices and their shared backing arrays, maps and nil maps, pointer vs value receivers, goroutines, channels, select, mutex, context, defer, io.Reader/Writer, encoding/json tags.
- Never put browser or DOM ideas in Go.
- Do not copy sentences between the TS and Go versions. Write each story fresh. Different product is fine.

## 7. Quality bar (self check before you finish)

1. Teachable: one clear core idea. The trap is real and named in BUSINESS LOGIC or EDGE CASES.
2. Real story: a real production situation with a real cost when it fails.
3. Starter fails, reference passes (the gate proves this). Never a one-character fix.
4. Tests: in the level band, cover happy path, exact boundary, empty or bad input, and the trap.
5. Idiomatic code: strict TS, gofmt + vet clean Go, good names, short functions, comments only where the why is not obvious.
6. Writing: every rule in section 3. Read your TASK once as a beginner. Fix any sentence you had to read twice.
7. No spoilers: TASK and HINTS never contain the solution code or the exact fix line.

## 7b. Lessons from review (mistakes writers made, do not repeat)

- Overloaded scope. Fix Bug challenges had 4 to 6 separate bugs at level 3 or 4. Limits: levels 1-2 one bug, levels 3-5 at most 2 bugs, levels 6-8 at most 3, levels 9-12 at most 4. Build challenges: one core idea plus its edge cases, not a list of unrelated rules.
- Wrong "// prints:" output in LEARN FIRST. Run every LEARN FIRST example for real before you finish (TS: save it to a scratch .ts file in your temp folder and run `npx tsx`; Go: put it in a temp dir with `package main` and a `func main`, run `go run .`). Delete the scratch files after.
- Hints that hand over the fix line. Hint 3 shows the order of steps, never the code or the exact operator to change.
- Jargon without meaning ("unit of work", "commit", "panic", "Bearer"). Give a 1-line meaning the first time.
- Test helpers that behave differently in the gate and the browser. Keep async tests simple: one awaited value, no timing tricks.

## 8. Process for one challenge

1. Write the file to `content/challenges/<id>.txt`. id pattern: `ts-l<level>-<slug>` or `go-l<level>-<slug>`.
2. Run: `npx tsx content/tools/gate.ts content/challenges/<id>.txt` (add `--verbose` to see every test result).
3. Fix every `[error]`. Fix `[warn]` lines too unless there is a clear reason.
4. Re-run until `OK`. Then do the section 7 self check and improve the text.
5. Never edit anything outside `content/challenges/` (writers) or `content/legacy/` (legacy writers). Never edit `content/tools/`, `src/`, or other agents' files.
