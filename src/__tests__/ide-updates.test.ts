import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearPlanNotes,
  formatPlanAsComments,
  loadPlanNotes,
  planStorageKey,
  savePlanNotes,
} from '../lib/storage/plans';
import {
  defaultIntervalDays,
  formatDueLabel,
  getActiveSrsItems,
  getDueSrsItems,
  rescheduleSrsItem,
  scheduleSrsItem,
  stopRepeatingSrsItem,
} from '../lib/storage/spaced-repetition';
import { clearUserLocalData } from '../lib/storage/clear-user-data';
import { parseChallenge } from '../lib/parser/challenge-parser';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { CHALLENGE_TYPES, generateMasterPrompt } from '../lib/prompts/master-prompt';
import { parseJudgeResponse, parseLineFeedback, parseSolutions } from '../lib/judge/judge-parser';
import { buildJudgeSystemPrompt, buildJudgeUserPrompt } from '../lib/judge/judge-prompt';
import { evaluateSubmissionLocally } from '../lib/judge/local-evaluator';
import { buildReturnableSnippet, getRunEngine, runChallengeLocally } from '../lib/runner/local-runner';
import { Challenge } from '../lib/types/challenge';

const projectRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

// Minimal localStorage + sessionStorage mocks for Node
const localMap = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (localMap.has(k) ? localMap.get(k)! : null),
  setItem: (k: string, v: string) => void localMap.set(k, String(v)),
  removeItem: (k: string) => void localMap.delete(k),
  clear: () => localMap.clear(),
  key: (i: number) => Array.from(localMap.keys())[i] ?? null,
  get length() {
    return localMap.size;
  },
} as Storage;

const sessionMap = new Map<string, string>();
(globalThis as unknown as { sessionStorage: Partial<Storage> }).sessionStorage = {
  removeItem: (k: string) => void sessionMap.delete(k),
};

async function run() {
  console.log('--- Starting IDE Updates Verification Tests ---');

  // 1. Plan & Notes Storage + Comment Formatting
  localMap.clear();
  const pKey = planStorageKey('builtin:ts-l1-expiry-guard', 'user-1');
  assert.equal(savePlanNotes(pKey, '1. Check <= 0\n2. Apply skew'), true);
  assert.equal(loadPlanNotes(pKey), '1. Check <= 0\n2. Apply skew');
  assert.equal(
    formatPlanAsComments('Check input\nReturn early', 'src/solution.ts'),
    '// Plan:\n// Check input\n// Return early\n'
  );
  assert.equal(
    formatPlanAsComments('Check input', 'solution.py'),
    '# Plan:\n# Check input\n'
  );
  assert.equal(
    formatPlanAsComments('Check input', 'query.sql'),
    '-- Plan:\n-- Check input\n'
  );
  clearPlanNotes(pKey);
  assert.equal(loadPlanNotes(pKey), '');

  // 2. Spaced Repetition Scheduler
  localMap.clear();
  assert.equal(defaultIntervalDays('PASS', 0), 3, 'First pass schedules 3 days');
  assert.equal(defaultIntervalDays('PASS', 1), 10, 'Second pass schedules 10 days');
  assert.equal(defaultIntervalDays('GAVE_UP', 0), 1, 'Give up schedules 1 day');

  const sampleChallenge: Challenge = {
    metadata: {
      track: 1,
      level: 1,
      type: 'Fix Bug',
      editableLanguage: 'typescript',
      editableFiles: ['src/solution.ts'],
      title: 'Expiry Guard',
    },
    task: 'Check token expiration',
    files: [
      {
        path: 'src/solution.ts',
        content: 'export function f(x: number) { return x <= 0; }',
        startContent: 'export function f(x: number) { return false; }',
        isEditable: true,
      },
    ],
    tests: [{ input: 'f(0)', expected: 'true', description: 'Zero is expired' }],
    reference: 'export function f(x: number) { return x <= 0; }',
  };

  const now = 1_700_000_000_000;
  scheduleSrsItem({
    userId: 'u1',
    key: 'local:abc',
    challenge: sampleChallenge,
    title: 'Expiry Guard',
    language: 'typescript',
    track: 1,
    level: 1,
    type: 'Fix Bug',
    verdict: 'PASS',
    now,
  });

  const active = getActiveSrsItems('u1');
  assert.equal(active.length, 1);
  assert.equal(active[0].intervalDays, 3);
  assert.equal(active[0].repetitionCount, 1);
  assert.ok(active[0].challengeSnapshot, 'Snapshot saved for pasted challenge');
  assert.equal(getDueSrsItems('u1', now + 2 * 86_400_000).length, 0, 'Not due at day 2');
  assert.equal(getDueSrsItems('u1', now + 3 * 86_400_000).length, 1, 'Due at day 3');
  assert.equal(formatDueLabel(now, now), 'Due now');

  rescheduleSrsItem('u1', 'local:abc', 10, now);
  assert.equal(getActiveSrsItems('u1')[0].intervalDays, 10);

  stopRepeatingSrsItem('u1', 'local:abc');
  assert.equal(getActiveSrsItems('u1').length, 0, 'Stopped item removed from active queue');

  // Sign-out clears plan and SRS keys
  savePlanNotes(pKey, 'Keep plan');
  scheduleSrsItem({
    userId: 'u1',
    key: 'builtin:test',
    builtinId: 'test',
    title: 'Test',
    language: 'typescript',
    track: 1,
    level: 1,
    type: 'Fix Bug',
    verdict: 'PASS',
    now,
  });
  clearUserLocalData();
  assert.equal(loadPlanNotes(pKey), '', 'Sign-out clears plan notes');
  assert.equal(getActiveSrsItems('u1').length, 0, 'Sign-out clears SRS queue');

  // 3. Parser TEST_CODE & Code Review Master Prompt
  const withTestCode = `---METADATA---
track: 1
level: 2
type: Code Review
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
Review the auth helper.

---FILE: src/solution.ts---
export function check(a: number) { return a > 0; }

---TESTS---
Input: check(1)
Expected: true
Description: Positive passes

---TEST_CODE---
console.log('running local test');

---REFERENCE---
export function check(a: number) { return Number.isFinite(a) && a > 0; }`;

  const parsed = parseChallenge(withTestCode);
  assert.equal(parsed.testCode, "console.log('running local test');", 'Parses optional ---TEST_CODE---');
  assert.equal(validateRawChallenge(withTestCode).valid, true, 'Challenge with ---TEST_CODE--- passes validation');
  assert.ok((CHALLENGE_TYPES as readonly string[]).includes('Code Review'), 'Code Review type is registered');

  const reviewPrompt = generateMasterPrompt({
    track: 1,
    level: 3,
    type: 'Code Review',
    language: 'TypeScript',
  });
  assert.ok(reviewPrompt.includes('CODE REVIEW DRILL RULES:'), 'Master prompt includes Code Review instructions');
  assert.ok(reviewPrompt.includes('---TEST_CODE---'), 'Master prompt includes optional ---TEST_CODE---');
  assert.ok(!reviewPrompt.includes('\u2014'), 'Master prompt has zero em dashes');

  // 4. Judge Parser, Prompt Modes & Local Evaluator
  const lineItems = parseLineFeedback('GOOD | Line 2 | Guard is solid\nISSUE | src/solution.ts:5 | Missing check');
  assert.equal(lineItems?.length, 2);
  assert.equal(lineItems?.[0].status, 'good');
  assert.equal(lineItems?.[1].status, 'issue');
  assert.equal(lineItems?.[1].file, 'src/solution.ts');

  const varieties = parseSolutions(`===APPROACH: Approach 1 - Guard===
Summary: Fast early return.
export function f() { return true; }

===APPROACH: Approach 2 - Functional===
Summary: Expression style.
const f = () => true;`);
  assert.equal(varieties?.length, 2);
  assert.equal(varieties?.[0].title, 'Approach 1 - Guard');
  assert.equal(varieties?.[1].title, 'Approach 2 - Functional');

  const fullJudgeRaw = `---VERDICT---
PASS
---MISTAKE_TYPE---
NONE
---SUMMARY---
All tests passed.
---BREAKDOWN---
- Worked: Boundary check handled.
---MODEL---
Dry run passed.
---ADVICE---
Clean code.
---LINE_FEEDBACK---
GOOD | Line 1 | Valid signature
---SOLUTIONS---
===APPROACH: Approach 1 - Guard===
Summary: Direct guard.
export function f(x: number) { return x <= 0; }
===APPROACH: Approach 2 - Ternary===
Summary: Concise expression.
export const f = (x: number) => x <= 0;`;

  const parsedJudge = parseJudgeResponse(fullJudgeRaw, 'gemini-2.0-flash');
  assert.equal(parsedJudge.lineFeedback?.[0].line, 1);
  assert.equal(parsedJudge.solutions?.length, 2);

  assert.ok(buildJudgeSystemPrompt('giveup').includes('---STEP_GUIDE---'), 'Give up prompt asks for STEP_GUIDE');
  assert.ok(
    buildJudgeSystemPrompt('compare_explanation').includes('---EXPLANATION_FEEDBACK---'),
    'Compare explanation prompt asks for EXPLANATION_FEEDBACK'
  );
  assert.ok(
    buildJudgeUserPrompt({
      challenge: sampleChallenge,
      userFiles: sampleChallenge.files,
      mode: 'compare_explanation',
      userExplanation: 'My code checks x <= 0 first.',
    }).includes('My code checks x <= 0 first.'),
    'User prompt includes developer explanation'
  );

  const giveUpRes = evaluateSubmissionLocally(sampleChallenge, sampleChallenge.files, 'local', { mode: 'giveup' });
  assert.equal(giveUpRes.gaveUp, true);
  assert.ok(giveUpRes.stepByStepGuide && giveUpRes.stepByStepGuide.length > 0, 'Give up provides step-by-step guide');
  assert.ok((giveUpRes.solutions?.length ?? 0) >= 2, 'Give up provides >= 2 solution varieties');

  const compareRes = evaluateSubmissionLocally(sampleChallenge, sampleChallenge.files, 'local', {
    mode: 'compare_explanation',
    userExplanation: 'I check whether x is less than or equal to zero so invalid timestamps fail safely.',
  });
  assert.ok(compareRes.explanationFeedback && compareRes.explanationFeedback.length > 0, 'Compare returns feedback');
  assert.ok((compareRes.solutions?.length ?? 0) >= 2, 'Compare unlocks >= 2 solution varieties');

  // 5. Local Runner Helpers & Static Contract Check
  assert.equal(buildReturnableSnippet('const a = 1; f(a)'), 'const a = 1;\nreturn (f(a));');
  const pythonStatic = await runChallengeLocally(
    {
      ...sampleChallenge,
      metadata: { ...sampleChallenge.metadata, editableLanguage: 'python', editableFiles: ['solution.py'] },
      files: [{ path: 'solution.py', content: 'def f(x):\n    return x <= 0\n', startContent: '', isEditable: true }],
      tests: [{ input: 'f(0)', expected: 'True', description: 'Zero returns True' }],
    },
    [{ path: 'solution.py', content: 'def f(x):\n    return x <= 0\n', startContent: '', isEditable: true }]
  );
  assert.equal(pythonStatic.mode, 'static-check');
  assert.equal(pythonStatic.failedCount, 0);

  // Run is offered only where code really executes
  const fileAt = (path: string, isEditable = true) => ({ path, content: '', startContent: '', isEditable });
  assert.equal(getRunEngine('TypeScript', [fileAt('solution.ts')]), 'js');
  assert.equal(getRunEngine('code', [fileAt('solution.js')]), 'js');
  assert.equal(getRunEngine('Go', [fileAt('main.go'), fileAt('client.ts', false)]), 'go');
  for (const [language, path] of [['Rust', 'main.rs'], ['PHP', 'index.php'], ['Python', 'main.py']]) {
    assert.equal(getRunEngine(language, [fileAt(path)]), null, `${language} has no Run button`);
  }
  assert.equal(getRunEngine('Python', [fileAt('main.py'), fileAt('client.ts', false)]), null, 'Read-only TS file does not enable Run');

  // 6. Anti-AI-Slop & Security Check across all updated/new UI files
  const uiFiles = [
    'src/components/workspace/PlanNotesPane.tsx',
    'src/components/workspace/ConsolePanel.tsx',
    'src/components/workspace/FeedbackDrawer.tsx',
    'src/components/workspace/CodeEditor.tsx',
    'src/components/workspace/WorkspaceHeader.tsx',
    'src/components/workspace/WorkspaceLayout.tsx',
    'src/components/workspace/TaskGuidePane.tsx',
    'src/components/challenges/SpacedRepetitionPanel.tsx',
    'src/app/studio/StudioPage.tsx',
  ];
  for (const rel of uiFiles) {
    const src = read(rel);
    assert.ok(!src.includes('\u2014'), `No em dashes in ${rel}`);
    assert.ok(!src.includes('Sparkles') && !src.includes('Zap') && !src.includes('Wand2'), `No banned icons in ${rel}`);
    if (rel !== 'src/components/workspace/CodeEditor.tsx') {
      assert.ok(src.includes('focus-visible:'), `Accessible focus rings present in ${rel}`);
    }
  }

  console.log('--- IDE Updates Verification Tests: All checks passed! ---');
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
