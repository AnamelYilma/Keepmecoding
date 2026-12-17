// KeepCoding - Master Prompt Generator
// Generates instructions for external chat AI to produce valid tagged challenges

import { formatHistoryForPrompt, HistoryRecord } from '../storage/history';

export interface PromptOptions {
  track: number;
  level: number;
  type: string;
  language: string;
  history?: HistoryRecord[];
}

export interface TrackDefinition {
  title: string;
  summary: string;
  category: 'Frontend' | 'Backend' | 'Security' | 'Systems & Architecture';
}

export const TRACK_DEFINITIONS: Record<number, TrackDefinition> = {
  1: {
    title: 'Backend authentication & access control',
    summary: 'JWT validation, token rotation, session lifecycles, OAuth2 grants, RBAC permissions, and password hashing.',
    category: 'Backend',
  },
  2: {
    title: 'Frontend UI & component craft',
    summary: 'Responsive layouts, design token contracts, interactive compound widgets, accessibility attributes, and visual micro-states.',
    category: 'Frontend',
  },
  3: {
    title: 'Frontend auth & guarded forms',
    summary: 'Login & signup flows, password confirmation, validation state machines, route protection, and auth session persistence.',
    category: 'Frontend',
  },
  4: {
    title: 'Frontend state & optimistic flows',
    summary: 'Reactive stores, event debouncing, optimistic cache updates, race condition defense, and asynchronous teardown.',
    category: 'Frontend',
  },
  5: {
    title: 'Backend business logic & domain rules',
    summary: 'Complex business invariants, validation pipelines, data transformation algorithms, transaction coordination, and error boundaries.',
    category: 'Backend',
  },
  6: {
    title: 'API & database persistence',
    summary: 'REST & GraphQL contract endpoints, SQL queries, migrations, transactional safety, cache invalidation, and cursor pagination.',
    category: 'Backend',
  },
  7: {
    title: 'Data security & runtime hardening',
    summary: 'Timing attack prevention, input sanitization, injection mitigation, constant-time cryptographic checks, and boundary asserts.',
    category: 'Security',
  },
  8: {
    title: 'Distributed systems & cloud workers',
    summary: 'Queue processing, idempotency keys, background job workers, event retry backoff, and asynchronous webhook pipelines.',
    category: 'Systems & Architecture',
  },
  9: {
    title: 'CLI, tooling & file parsers',
    summary: 'Command line utilities, streaming file parsers, binary protocol decoders, AST transformations, and memory efficiency.',
    category: 'Systems & Architecture',
  },
  10: {
    title: 'Mobile & offline synchronization',
    summary: 'Offline-first storage, optimistic local queues, delta reconciliation, connection rehydration, and platform bridge logic.',
    category: 'Systems & Architecture',
  },
};

export const CHALLENGE_TYPES = [
  'Fix Bug',
  'Build Logic',
  'Code Review',
  'Refactor',
  'Find Bug',
  'Edge Cases',
  'Explain & Analyze',
] as const;

// Levels set how big and how strict a challenge is. Every level covers every dimension;
// the topic comes from the track, domain and type, never from the level.
export const LEVEL_DEPTHS = [
  { max: 2, label: 'Starter', summary: 'small and simple, basic care in every dimension' },
  { max: 5, label: 'Core', summary: 'a few connected steps, solid care in every dimension' },
  { max: 8, label: 'Advanced', summary: 'several coordinated parts, strict care in every dimension' },
  { max: 12, label: 'Expert', summary: 'large and production-grade, uncompromising care in every dimension' },
] as const;

export function describeLevel(level: number): string {
  const depth = LEVEL_DEPTHS.find((d) => level <= d.max) ?? LEVEL_DEPTHS[LEVEL_DEPTHS.length - 1];
  return `${depth.label}: ${depth.summary}`;
}

/** Cleans a user-typed custom challenge type so it stays one short line in the METADATA block. */
export function normalizeChallengeType(value: string, fallback = 'Fix Bug'): string {
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/-{3,}/g, '-').replace(/\s+/g, ' ').trim().slice(0, 40);
  return clean || fallback;
}

const LEVEL_DEPTH_CURVE = `LEVEL DEPTH CURVE (STRICTLY REQUIRED):
The level sets HOW MUCH and HOW STRICT, never WHAT KIND. At every level the challenge must exercise ALL of these dimensions together:
building working behavior, code quality and structure, input validation and checks, security of data and inputs, and debugging and edge-case reasoning.
The topic comes from the track, domain and challenge type above. Do not turn a level into a fixed topic such as "fundamentals" or "security".
Beginner levels must NEVER be overwhelmed with multi-function systems. Advanced levels must NEVER have trivial 1-line fixes.
- Levels 1 to 2 (Starter depth):
  * Task / Function Count: EXACTLY 1 focused function or bug fix (maximum 2 small helper functions).
  * Acceptance Test Count: 2 to 3 tests.
  * Code Scope: 5 to 15 lines of code to write/edit.
  * Rigor in every dimension: the obvious happy path works, clear names, one or two basic input checks, no unsafe use of input, and one simple edge case to reason about.
  * CRITICAL BAN: NEVER ask for a 1-character or 1-line trivial fix (e.g. NEVER just change <= to >=). The solver must write a real function with defensive checks. NEVER ask for more than 2 functions at Level 1 or 2!
- Levels 3 to 5 (Core depth):
  * Task / Function Count: 2 to 3 functions or tasks.
  * Acceptance Test Count: 3 to 5 tests.
  * Code Scope: 10 to 25 lines of code. STRICT RULE: NEVER a trivial 1-line or 1-word fix.
  * Rigor in every dimension: correct behavior across a few connected steps, small well-shaped functions, validation of every input, safe handling of untrusted data, and several edge cases including empty and boundary values.
- Levels 6 to 8 (Advanced depth):
  * Task / Function Count: 4 to 5 functions or tasks.
  * Acceptance Test Count: 5 to 7 tests.
  * Code Scope: 18 to 40 lines of code.
  * Rigor in every dimension: coordinated parts that keep their invariants, clean error paths, strict validation with clear failure results, no exploitable gaps for the given domain, and debugging of subtle state or ordering bugs.
- Levels 9 to 12 (Expert depth):
  * Task / Function Count: 6 to 8 coordinated tasks or functions.
  * Acceptance Test Count: 7 to 10+ tests.
  * Code Scope: 25 to 50 lines of code.
  * Rigor in every dimension: production-grade behavior under load, failure and concurrency where the domain allows it, maintainable structure, exhaustive validation, defense against abuse and hostile input, and hard-to-find bugs that need careful reasoning.`;

export const SUPPORTED_LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'SQL',
  'HTML/CSS',
] as const;

const LEARNER_TASK_RULES = `CRITICAL CLARITY RULE: Write for a beginner whose first language is not English. Use short sentences and plain, common words. Show an example before you state a rule. Give a 1-line meaning the first time you use any technical or business word.
TASK TEXT LAYOUT RULE: The task text is shown line by line. Start every content line with "- " or "1. ". Never start a line with a word followed by a colon (like "Hint 1:") unless it is a section header. Indent every line of example code by 4 spaces and keep each code line short.`;

const GUIDED_TASK_FORMAT = `---TASK---
Write the task explanation using EXACTLY these section headers, in this order.
${LEARNER_TASK_RULES}

ACTION:
[1 or 2 words: BUILD, FIX BUG, REFACTOR, FIND BUG, or EDGE CASES]

REAL-LIFE STORY:
2 to 3 short lines: where this code lives in a real product and who uses it. Use familiar domains only (a shop, a bank account, a library, a bus ticket, a to-do app).
- Then give a 1-line meaning for every business word, e.g. "- discount = money taken off the price".

GOAL:
1 to 2 short sentences stating the exact objective in plain English.

CURRENT VS EXPECTED BEHAVIOR:
- Current: What the code currently does wrong or what is missing.
- Expected: What the code must do when working correctly.

LEARN FIRST:
Teach only the 1 or 2 NEW code ideas this task needs. Every other idea must be something a learner at this level already knows. For each new idea:
- [Idea name] = 1-line simple meaning.
- A small COMPLETE runnable example on a DIFFERENT toy problem (never the task answer, never the task domain). It has an entry point (main function or top-level call), prints output, and a comment shows the printed result, e.g. "// prints: 7". Indent each code line by 4 spaces.
Do NOT send the learner to search links or outside pages. Everything needed is on this page.

BUSINESS LOGIC:
- One line per rule: the rule, then why it exists in the real world, e.g. "- Quantity must be 1 or more. Quantity -5 would mean the shop pays the customer, so reject it."

WHERE TO WORK:
- Edit: [file path and function name to inspect/modify]
- Reference: [read-only companion files and what each is for]

HOW TO APPROACH THIS:
3 to 4 numbered steps showing how a senior developer thinks, e.g. 1. Check the input. 2. Do the math. 3. Apply the business rule. 4. Return a clean result or a clear error. Guide the reasoning only. DO NOT write solution code.

EDGE CASES TO WATCH:
Show edge cases as an input and output table, one row per line, e.g. "- applyDiscount(100, 0) -> 100 (no discount)". Cover boundary inputs, equal-value thresholds, and empty or invalid values.

FINISH CHECKLIST:
- One line per exact function the learner must write or fix, with its name and what it returns, matched to the tests (e.g. "- calculateTotal(items) returns the total in cents (tests 1 to 3)").

HINTS:
- Hint 1, a small nudge: which idea or line to look at first.
- Hint 2, a bigger push: the key check or step that is missing.
- Hint 3, the shape of the code (for example the order of the if checks) without the real answer.`;

const ADVANCED_TASK_FORMAT = `---TASK---
Write the task specification using EXACTLY these section headers, in this order.
${LEARNER_TASK_RULES}

ACTION:
[1 or 2 words: BUILD, FIX BUG, REFACTOR, FIND BUG, or EDGE CASES]

REAL-LIFE STORY:
2 to 3 short lines: which real product uses this code and who depends on it. Give a 1-line meaning for every business word.

OBJECTIVE & ARCHITECTURAL CONTEXT:
1-2 simple sentences stating the system goal, layer, and purpose in plain English without unnecessary academic words.

CURRENT VS EXPECTED BEHAVIOR:
- Current: What the code currently does wrong or what is missing.
- Expected: What the code must do when working correctly.

LEARN FIRST:
- Only for a code idea that is new at this level (max 1): a 1-line meaning plus a short complete runnable example on a different toy problem, with printed output shown in a comment. Indent code by 4 spaces. Skip this section if nothing is new. Never use search links.

BUSINESS LOGIC:
- One line per rule and why it exists in the real world.

TARGET BOUNDARY:
- Editable: [target file(s) and entrypoints]
- System Contracts: [interfaces, schemas, or companion modules]

FAILURE MODES & SYSTEM INVARIANTS:
State invariants, concurrency, or integrity rules that must be maintained. Keep sentences simple and direct.

HOW TO APPROACH THIS:
3 to 4 numbered senior-developer thinking steps. No solution code.

EDGE CASES & CONSTRAINTS:
Boundary conditions, exploit vectors, or scale/timing limits. An input -> output table is fine.

FINISH CHECKLIST:
- One line per exact function to write or fix, matched to the tests.

HINTS:
- Hint 1, a small nudge. Hint 2, a bigger push. Hint 3, the shape of the code without the answer. One hint per line.`;

/**
 * Builds the complete master prompt for external AI generation.
 */
export function generateMasterPrompt(options: PromptOptions): string {
  const trackInfo = TRACK_DEFINITIONS[options.track] || TRACK_DEFINITIONS[1];
  const type = normalizeChallengeType(options.type);
  const historyText = formatHistoryForPrompt(options.history || []);
  const isGuidedLevel = options.level <= 5;

  const taskFormatSpec = isGuidedLevel ? GUIDED_TASK_FORMAT : ADVANCED_TASK_FORMAT;

  return `You are the KeepCoding Challenge Architect.
Do not write the challenge immediately. First ask whether the developer already has a topic, real problem, coding technique, or code they want to turn into a challenge, or wants you to suggest a topic. Ask one focused follow-up question at a time until you understand their goal. If they bring code or a repository link, ask what matters and include only the relevant code in the final challenge. The challenge must be understandable without opening external links. If they want you to suggest a topic, choose one based on the selected track, level, and language.

DEVELOPER REQUEST:
- Track ${options.track}: ${trackInfo.title} (${trackInfo.summary})
- Difficulty Level: ${options.level} of 12 (${describeLevel(options.level)}. Higher levels are bigger, stricter and deeper in every dimension, never a different topic.)
- Challenge Type: ${type}
- Primary Language: ${options.language}

${LEVEL_DEPTH_CURVE}

LANGUAGE ECOSYSTEM ALIGNMENT (STRICTLY REQUIRED):
- Match the problem naturally to the target language:
  * TypeScript / JavaScript: Modern web UI, async promises, discriminated unions, form validation, client state.
  * Go: Goroutines, channels, HTTP handlers, middleware, JSON decoders, microservice resilience. (NEVER generate browser DOM or form touched state machines for Go!)
  * Rust: Memory safety, Result/Option error handling, traits, iterators, CLI tools. (NEVER generate browser DOM or form touched state machines for Rust!)
  * Python: Data manipulation, list comprehensions, FastAPI/Flask route logic, file parsers.
  * PHP: Web request lifecycle, HTTP middleware, SQL query builders, arrays. (NEVER generate browser DOM form touched state machines for PHP!)

ANTI-SPOON-FEEDING & CLARITY RULE:
Under CURRENT VS EXPECTED BEHAVIOR, HOW TO APPROACH THIS and FINISH CHECKLIST, define what the code must do and list the acceptance criteria.
NEVER reveal the exact code diff, bug line, or step-by-step solution pseudo-code in the task guide. LEARN FIRST examples and HINTS must teach the idea on a different toy problem, never the answer. The developer must debug and write the code themselves.

PREVIOUS CHALLENGE HISTORY (DO NOT REPEAT CONCEPTS FROM THESE):
${historyText}

TAGGED FORMAT SPECIFICATION:
Your response must use the exact KeepCoding tagged block format below.
Do not wrap your entire answer in conversational preamble. Start directly with ---METADATA---:

---METADATA---
track: ${options.track}
level: ${options.level}
type: ${type}
editableLanguage: ${options.language.toLowerCase()}
editableFiles: [comma-separated path(s) developer should edit, e.g. src/auth.ts]

${taskFormatSpec}

---FILE: path/to/file.ext---
[Source code for the file. For multi-file challenges, use multiple ---FILE: path--- blocks.
Append (readonly) in the tag like ---FILE: path/config.ts (readonly)--- for read-only companion files.
IMPORTANT: Put raw code directly under the ---FILE--- tag. DO NOT wrap the code in markdown backtick fences (no \`\`\`${options.language.toLowerCase()}) and DO NOT write the language name above the code.]

---TESTS---
Input: [concrete input]
Expected: [expected output or behavior]
Description: [what this test validates, e.g. Expired token must be rejected]

Input: [edge case input]
Expected: [expected output]
Description: [edge case behavior]

---REFERENCE---
[Concise reference solution or targeted diff showing the correct implementation.
STRICT REQUIREMENT: Must be 300 lines or fewer. NEVER duplicate entire multi-file projects here.]

${
  type.toLowerCase().includes('review') || type.toLowerCase().includes('explain') || type.toLowerCase().includes('find bug') || type === 'Predict output'
    ? `TEXT-ANSWER / REVIEW FILE:
---ANSWER_FILE: ${type.toLowerCase().includes('review') ? 'review.md' : 'answer.md'}---
${
  type.toLowerCase().includes('review')
    ? `# Code Review Findings
1. Bug / Security / Edge-case issues found:
2. Why each issue matters in production:
3. Recommended fix:`
    : '# Your analysis / explanation goes here:'
}
`
    : ''
}
${
  type.toLowerCase().includes('review')
    ? `CODE REVIEW DRILL RULES:
- Present realistic AI-written code in ---FILE: ...--- that ALREADY passes basic happy-path tests, so it looks clean at first glance.
- Hide 1 to 3 realistic flaws (for example: missing auth/ownership check, bad boundary/edge case, or async/state race condition).
- The developer must spot the flaws in review.md (and optionally fix them in the editable file).
`
    : ''
}
OPTIONAL RUNNABLE TEST HARNESS (for local "Run Tests" debug console without AI):
---TEST_CODE---
[Optional self-contained test script in ${options.language.toLowerCase()} using standard console.log/assert only (no external Jest/Vitest/Mocha imports). For JS/TS, import or reference the exported functions from the starter file and log clear PASS/FAIL lines so the learner can run tests and inspect debug logs locally.]

CRITICAL VALIDATION RULES:
1. Use only the files needed for the task, usually 1 to 4. Maximum 10 code files.
2. Strongly prefer fewer than 500 lines per file. Never exceed 1000 lines in a file.
3. Exactly 1 editable language (${options.language.toLowerCase()}).
4. Under ---FILE: ...---, output clean raw code only without code fences (\`\`\`) or language headers.
5. Reference solution must be under 300 lines.
6. Code must be realistic, production-minded, and self-contained.
7. Provide test cases calibrated to the level: 2 to 3 tests for Levels 1-2; 3 to 5 tests for Levels 3-5; 5 to 7 tests for Levels 6-8; 7 to 10 tests for Levels 9-12. Never exceed 3 tests for Level 1 or 2.
8. Under ---TESTS---, write concrete, runnable expressions in Input: (e.g. fn("arg") or const x = new Foo(); x.bar()) and exact JSON/literal Expected: values so the browser test runner can execute them directly and show debug logs.
9. Under ---TASK---, NEVER provide the final solution code or exact code diff. The goal is hands-on practice.
10. NEVER use em dash characters. Use standard hyphens (-), colons (:), or commas.
`;
}

export interface ChallengeAuthorPromptInput {
  mode: 'idea' | 'suggest';
  language: string;
  level: number;
  domain?: string;
  challengeType?: string;
  context?: string;
}

export function generateChallengeAuthorPrompt(input: ChallengeAuthorPromptInput): string {
  const context = input.context?.trim();
  const domain = normalizeChallengeType(input.domain ?? '', 'Backend API & Middleware');
  const type = normalizeChallengeType(input.challengeType ?? '');
  const langLower = input.language.toLowerCase();
  const fileExt = langLower === 'python' ? 'py' : langLower === 'go' ? 'go' : langLower === 'rust' ? 'rs' : 'ts';

  const domainGuidance: Record<string, string> = {
    'Backend API & Middleware': 'REST endpoints, request validation, HTTP status codes, error middleware, route handlers, and serialization.',
    'Auth, JWT & Sessions': 'JWT validation, token expiration, clock-skew tolerance, refresh token rotation, session lifecycle, RBAC guards, and password hashing.',
    'Database & SQL Schemas': 'SQL queries, relational constraints, transaction commit/rollback, schema migrations, indexing, and connection pools.',
    'Frontend UI & Forms': 'Form validation state machines, controlled inputs, accessible widgets (ARIA, keyboard navigation), design tokens, and layout contracts.',
    'State & Async Race Conditions': 'Event debouncing, throttling, optimistic UI updates, abort controller cancellation, async fetch race conditions, and client cache.',
    'Distributed Systems & Workers': 'Webhook verification, idempotency keys, background worker queues, exponential backoff, and rate limiters.',
    'Data Security & Hardening': 'Timing attack mitigation, input sanitization, SQL/NoSQL injection defense, constant-time comparisons, and boundary asserts.',
  };

  // A custom domain from "Other" has no preset guidance; describe it neutrally instead of borrowing another domain's.
  const domainSummary = domainGuidance[domain] || `Developer-chosen area. Build a realistic production scenario in ${domain}.`;

  const suggestInstructions = `1. DO NOT ask the developer if they have an idea or ask vague questions.
2. In your very first reply, immediately output one complete, production-grade practice challenge matching the exact specifications below.
3. The problem must be a realistic, practical scenario that a real web developer faces in production, not a toy algorithm or math quiz.`;

  const ideaInstructions = context
    ? `1. Review the developer's provided context below:
<developer_context>
${context}
</developer_context>
2. Turn this context directly into one complete, focused practice challenge.
3. Do not engage in a long back-and-forth conversation. Immediately output the complete tagged challenge.`
    : `1. Ask the developer one short question: what specific bug, feature, or topic they want to practice.
2. Wait for their answer before generating the challenge.
3. As soon as they reply with their topic or bug, immediately output one complete, production-grade practice challenge in the exact tagged format below, calibrated to the target language and difficulty level.`;

  const targetSpecification = input.mode === 'idea'
    ? `- Primary Language: ${input.language}
- Difficulty Level: ${input.level} of 12 (${describeLevel(input.level)}. Higher levels are bigger, stricter and deeper in every dimension, never a different topic.)`
    : `- Primary Language: ${input.language}
- Difficulty Level: ${input.level} of 12 (${describeLevel(input.level)}. Higher levels are bigger, stricter and deeper in every dimension, never a different topic.)
- Web Domain: ${domain} (${domainSummary})
- Challenge Type: ${type}`;

  return `You are the KeepCoding Challenge Architect for Web Developers.
Your mission is to generate a hands-on, production-grade coding challenge to build real developer muscle memory.

TARGET SPECIFICATION:
${targetSpecification}

${LEVEL_DEPTH_CURVE}

LANGUAGE ECOSYSTEM ALIGNMENT (STRICTLY REQUIRED):
- Match the problem naturally to the target language:
  * TypeScript / JavaScript: Modern web UI, async promises, discriminated unions, form validation, client state.
  * Go: Goroutines, channels, HTTP handlers, middleware, JSON decoders, microservice resilience. (NEVER generate browser DOM or form touched state machines for Go!)
  * Rust: Memory safety, Result/Option error handling, traits, iterators, CLI tools. (NEVER generate browser DOM or form touched state machines for Rust!)
  * Python: Data manipulation, list comprehensions, FastAPI/Flask route logic, file parsers.
  * PHP: Web request lifecycle, HTTP middleware, SQL query builders, arrays. (NEVER generate browser DOM form touched state machines for PHP!)

ANTI-SPOON-FEEDING & CLARITY RULE:
Under CURRENT VS EXPECTED BEHAVIOR, HOW TO APPROACH THIS and FINISH CHECKLIST, define what the code must do and list the acceptance criteria.
NEVER reveal the exact code diff, bug line, or step-by-step solution pseudo-code in the task guide. LEARN FIRST examples and HINTS must teach the idea on a different toy problem, never the answer. The developer must debug and write the code themselves.

GENERATION INSTRUCTIONS:
${input.mode === 'suggest' ? suggestInstructions : ideaInstructions}

TAGGED FORMAT SPECIFICATION (CRITICAL: You MUST use this exact block format):
Output the challenge using the exact tags shown below. Do not use square brackets (never use [metadata] or [task]). Do not wrap code files in markdown backtick fences.

---METADATA---
track: 1
level: ${input.level}
type: ${input.mode === 'idea' ? '[Infer from developer topic, e.g. Fix Bug, Build Feature, Refactor, or Security Hardening]' : type}
topic: ${input.mode === 'idea' ? '[Infer concise 2-5 word topic from developer answer, e.g. JWT Clock Skew]' : domain}
title: [Punchy, practical 3 to 7 word challenge title, e.g. Verify Expired Access Tokens with Clock Skew]
editableLanguage: ${langLower}
editableFiles: src/solution.${fileExt}

${input.level <= 5 ? GUIDED_TASK_FORMAT : ADVANCED_TASK_FORMAT}

In WHERE TO WORK or TARGET BOUNDARY, the editable file is src/solution.${fileExt} and companion types live in src/types.${fileExt}. Target functions: EXACTLY 1 function for Levels 1-2; 2-3 functions for Levels 3-5; 4-5 functions for Levels 6-8; 6-8 functions for Levels 9-12.

---FILE: src/solution.${fileExt}---
[Provide the starter code that the solver will edit. Put clean raw code here without markdown backtick fences.
If you need additional companion files (e.g. types or models), use another ---FILE: path--- block and append (readonly) if it should not be edited, e.g.:
---FILE: src/types.${fileExt} (readonly)---]

---TESTS---
Input: [First concrete runnable test expression, e.g. validateToken("expired_jwt_token")]
Expected: [Exact JSON or primitive expected value, e.g. { "valid": false, "error": "token_expired" }]
Description: [What this test validates, e.g. Expired tokens must be rejected with token_expired code]

Input: [Second runnable test expression with edge cases, e.g. validateToken("valid_token_with_future_exp")]
Expected: [Exact JSON or primitive expected value, e.g. { "valid": true, "payload": { "userId": "u123" } }]
Description: [What this test validates, e.g. Valid unexpired tokens must pass and return decoded payload]

${
  type.toLowerCase().includes('review')
    ? `---ANSWER_FILE: review.md---
# Code Review Findings
1. Hidden bugs, auth gaps, or edge-case flaws:
2. Impact in production:
3. Proposed fix:

`
    : ''
}---TEST_CODE---
[Optional self-contained test runner snippet in ${langLower} using standard console.log/assert (no external test framework imports) so the learner can run tests and view debug logs locally before submitting.]

---REFERENCE---
[Concise reference solution showing the correct, bug-free implementation under 300 lines.]

CRITICAL RULES:
1. Output MUST start with ---METADATA--- and end with ---REFERENCE---.
2. Put raw code directly inside ---FILE: ...--- without code fences (\`\`\`).
3. Under ---TESTS---, provide test cases calibrated to the level: 2 to 3 tests for Levels 1-2; 3 to 5 tests for Levels 3-5; 5 to 7 tests for Levels 6-8; 7 to 10 tests for Levels 9-12. Use the "Input: / Expected: / Description:" format with runnable expressions and exact expected values. Do not require external test frameworks like Jest or Vitest.
4. If the Challenge Type is Code Review, make the starter code look clean and pass basic happy-path tests while hiding 1 to 3 real flaws (missing auth check, edge case bug, or race condition) for the developer to catch.
5. Avoid em dash characters. Keep descriptions clear, practical, and punchy.`;
}
