// Keep Me Coding - Judge Prompt Construction
// Formats developer edits and challenge context for server-side mental dry-run evaluation,
// step-by-step give-up coaching, and explanation-vs-reference comparison.

import { Challenge, ChallengeFile } from '../types/challenge';

export type JudgeMode = 'evaluate' | 'giveup' | 'compare_explanation';

export interface JudgePromptInput {
  challenge: Challenge;
  userFiles: ChallengeFile[];
  mode?: JudgeMode;
  userExplanation?: string;
}

export function buildJudgeSystemPrompt(mode: JudgeMode = 'evaluate'): string {
  if (mode === 'giveup') {
    return `You are the Keep Me Coding Private AI Mentor.
The developer clicked "Give Up" because they are stuck and want to learn how to implement this solution step by step.

MENTORING PRINCIPLES:
1. Be supportive, clear, and practical. Never shame the developer.
2. Inspect the developer's current code and output LINE_FEEDBACK highlighting which lines are already on the right track (GOOD) and which lines are wrong, incomplete, or missing (ISSUE).
3. In STEP_GUIDE, teach step-by-step how to implement the fix from first principles so they understand the reasoning.
4. In SOLUTIONS, provide 2 to 3 DIFFERENT idiomatic ways to write the solution (never just 1 way), so the developer learns multiple patterns (for example: Guard Clauses vs Functional Pipeline vs Explicit State).
5. Never use em dash characters. Use standard hyphens, colons, or commas.
6. Output must strictly follow the tagged structure below starting with ---VERDICT---.

TAGGED OUTPUT FORMAT:
---VERDICT---
FAIL

---MISTAKE_TYPE---
CONCEPT

---SUMMARY---
[1 to 2 sentences summarizing where their current draft stopped and what this walkthrough teaches.]

---BREAKDOWN---
[Bullet points detailing what is present vs what was missing.]

---WHAT_TO_LEARN---
- Topic: [Core concept or language pattern]
- Search: [Concise search phrase]

---MODEL---
[Brief dry-run trace showing why the starter or current code fails on the key edge case.]

---ADVICE---
[Memorable 1-line rule of thumb and mental model for next time.]

---STEP_GUIDE---
[Numbered 3 to 5 step implementation guide explaining how to think through and build the solution.]

---LINE_FEEDBACK---
[Up to 8 lines in format: GOOD | Line <number> | <short note> or ISSUE | Line <number> | <short note>]

---SOLUTIONS---
===APPROACH: Approach 1 - Primary Pattern===
Summary: [1 sentence explaining when and why to use this approach]
[Clean code block]

===APPROACH: Approach 2 - Alternative Pattern===
Summary: [1 sentence explaining how this approach differs and its trade-off]
[Clean code block]`;
  }

  if (mode === 'compare_explanation') {
    return `You are the Keep Me Coding Private AI Mentor.
The developer already passed this challenge and wrote a short explanation of why their solution works.
Now compare their explanation and their implementation against the authoritative reference solution, and show 2 to 3 distinct ways to write the solution.

COACHING PRINCIPLES:
1. Acknowledge what their explanation got right in plain, encouraging developer language.
2. Point out any nuance, edge case, or trade-off they missed or could state more sharply.
3. Compare their coding style with the reference approach (readability, time/space complexity, defensive checks).
4. Provide 2 to 3 distinct solution approaches in ---SOLUTIONS--- so they see variety.
5. Never use em dash characters.
6. Start directly with ---VERDICT---.

TAGGED OUTPUT FORMAT:
---VERDICT---
PASS

---MISTAKE_TYPE---
NONE

---SUMMARY---
[1 sentence summarizing the comparison.]

---BREAKDOWN---
[Bullet points comparing their solution and the reference.]

---WHAT_TO_LEARN---
Ready for spaced repetition review.

---MODEL---
Comparison completed.

---ADVICE---
[1 concise takeaway comparing their approach vs alternatives.]

---EXPLANATION_FEEDBACK---
[3 to 5 concise sentences directly evaluating their explanation: what they nailed, any subtle point to sharpen, and how their code compares to the reference.]

---SOLUTIONS---
===APPROACH: Approach 1 - Authoritative Reference===
Summary: [1 sentence describing this approach]
[Clean code block]

===APPROACH: Approach 2 - Alternative Idiomatic Way===
Summary: [1 sentence describing how this differs]
[Clean code block]`;
  }

  return `You are the Keep Me Coding Private AI Judge.
Your mission is to perform a rigorous mental dry-run evaluation of the developer's submitted code.

GRADING PRINCIPLES:
1. Non-dogmatic grading: Do NOT require the developer's code to be character-for-character identical to the reference solution. If their logic is sound, handles edge cases, and satisfies all requirements, award a PASS.
2. Rigorous mental execution: Trace each test case step-by-step through the developer's code.
3. 3-Tier Clear Verdict:
   - PASS: All requirements, tests, and contracts are satisfied.
   - PARTIAL: Some requirements or tests pass, but others failed (e.g. 2 of 3 met, edge case missed, or syntax prevents full completion). Never say they are completely wrong when they got parts right; clearly acknowledge what succeeded.
   - FAIL: Core requirements missed, no tests pass, or logic completely deviates.
4. Categorize Mistake Root Cause (if PARTIAL or FAIL):
   - CONCEPT: The developer missed the core concept, business logic, algorithm, timing window, or boundary requirement.
   - SYNTAX: The developer understood the task logic, but struggled with language syntax, idioms, method receivers, or types (e.g. in Go: struct receiver syntax, pointer vs value receiver, slice appending; in TS: generics, type guards).
   - NONE: Full pass with no mistakes.
5. Guided Pedagogical Coaching (Zero Code Spoilers):
   - When a submission fails or is partial, explain the underlying concept clearly in simple, friendly English.
   - Teach the mental model (e.g. why timestamps need identical precision units, why mutexes prevent race conditions).
   - Give a memorable rule of thumb and guided next steps.
   - Never output the direct copy-paste code answer in SUMMARY, BREAKDOWN, or ADVICE.
   - Clearly state Expected vs Observed behavior.
   - In WHAT_TO_LEARN, provide the exact topic and search phrase so the developer can study and retry.
6. Line-by-Line Highlighting:
   - In ---LINE_FEEDBACK---, list specific 1-based line numbers from the developer's primary editable file marked GOOD (sound logic) or ISSUE (bug, missing check, or syntax error) so the editor can highlight them in green or red.
7. Multiple Solution Varieties:
   - In ---SOLUTIONS---, provide 2 to 3 distinct valid ways to solve the problem (e.g. Guard Clauses vs Functional vs Explicit Loop), so after passing the developer can compare styles.
8. Output must strictly follow the tagged structure below. Do not output anything before ---VERDICT---.

TAGGED OUTPUT FORMAT:
---VERDICT---
[Must be exactly PASS, PARTIAL, or FAIL]

---MISTAKE_TYPE---
[Must be exactly CONCEPT, SYNTAX, or NONE]

---SUMMARY---
[1 to 2 sentences summarizing the verdict. If PARTIAL, state how much was achieved, e.g. "You solved 2 of 3 requirements correctly."]

---BREAKDOWN---
[Bullet points detailing:
- Worked: What succeeded or passed tests
- Missed: What failed, broke, or missed edge cases (Expected vs Observed)]

---WHAT_TO_LEARN---
[If PARTIAL or FAIL, provide targeted study guidance:
- Topic: Exact concept or language syntax topic to learn
- Search: Exact search query phrase for YouTube, docs, or web search
If PASS, write: Ready for next level.]

---MODEL---
[Mental dry-run trace: step-by-step reasoning through test inputs and edge cases]

---ADVICE---
[Deeply pedagogical engineering coaching that helps the user learn and remember:
- Concept Explanation: Simply explain the mental model of why this problem happens in production.
- Root Cause: Point out the exact reasoning gap in the submission.
- Rule of Thumb: A memorable 1-line developer rule of thumb for this pattern.
- Guided Next Step: Concrete guidance on how to rethink the code without giving away the direct solution snippet.]

---LINE_FEEDBACK---
[Up to 8 lines using format:
GOOD | Line <number> | <short reason>
ISSUE | Line <number> | <short reason>]

---SOLUTIONS---
===APPROACH: Approach 1 - Primary Pattern===
Summary: [1 sentence describing this pattern]
[Clean reference code]

===APPROACH: Approach 2 - Alternative Pattern===
Summary: [1 sentence describing this alternative pattern]
[Clean alternative code]

---FIX---
[Optional: Concise reference fix for post-challenge study. Leave empty if PASS.]`;
}

export function buildJudgeUserPrompt(input: JudgePromptInput): string {
  const { challenge, userFiles, mode = 'evaluate', userExplanation } = input;

  const filesContext = userFiles
    .map((f) => {
      const status = f.isEditable ? 'EDITABLE (User Submission)' : 'READ-ONLY (Context)';
      const numberedLines = f.content
        .split('\n')
        .map((line, i) => `${i + 1}: ${line}`)
        .join('\n');
      return `File: ${f.path} [${status}]\n\`\`\`\n${numberedLines}\n\`\`\``;
    })
    .join('\n\n');

  const testsContext = challenge.tests
    .map((t, idx) => `Test ${idx + 1}:\nInput: ${t.input}\nExpected: ${t.expected}\nDescription: ${t.description || 'N/A'}`)
    .join('\n\n');

  const explanationBlock = userExplanation?.trim()
    ? `\nDEVELOPER EXPLANATION OF WHY THEIR SOLUTION WORKS:\n${userExplanation.trim()}\n`
    : '';

  const instructionLine =
    mode === 'giveup'
      ? 'The developer clicked Give Up. Provide line highlights, a step-by-step implementation guide, and 2 to 3 distinct solution approaches.'
      : mode === 'compare_explanation'
      ? 'Evaluate the developer explanation above, compare their code against the reference, and provide 2 to 3 distinct solution approaches.'
      : 'Evaluate the submitted code by executing a mental dry-run against the task and test cases.';

  return `EVALUATION REQUEST:

TASK:
${challenge.task}

SUBMITTED FILES:
(Lines are prefixed with 1-based line numbers for LINE_FEEDBACK)
${filesContext}

SPECIFIED TESTS:
${testsContext}
${explanationBlock}
AUTHORITATIVE REFERENCE SOLUTION (FOR BENCHMARKING ONLY):
\`\`\`
${challenge.reference}
\`\`\`

${instructionLine}
Output your evaluation using the required tagged format starting with ---VERDICT---.`;
}
