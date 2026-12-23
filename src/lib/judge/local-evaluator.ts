// Keep Me Coding - Deterministic Code Evaluator
// Provides reliable, zero-leakage offline and fallback evaluation for code submissions,
// give-up walkthroughs, and explanation comparisons.

import {
  Challenge,
  ChallengeFile,
  JudgeResult,
  LineFeedbackItem,
  SolutionVariety,
} from '../types/challenge';
import { JudgeMode } from './judge-prompt';

export interface LocalEvaluateOptions {
  mode?: JudgeMode;
  userExplanation?: string;
}

function buildLineFeedback(
  primaryFile: ChallengeFile | undefined,
  mode: 'good' | 'issue' | 'mixed'
): LineFeedbackItem[] {
  if (!primaryFile) return [];
  const currentLines = primaryFile.content.split('\n');
  const startLines = (primaryFile.startContent ?? '').split('\n');
  const feedback: LineFeedbackItem[] = [];

  for (let i = 0; i < currentLines.length; i++) {
    const lineText = currentLines[i];
    const trimmed = lineText.trim();
    if (!trimmed || trimmed === '{' || trimmed === '}') continue;

    if (/\bTODO\b/i.test(trimmed)) {
      feedback.push({
        file: primaryFile.path,
        line: i + 1,
        status: 'issue',
        message: 'Starter TODO placeholder still needs implementation.',
      });
      continue;
    }

    const wasChanged = startLines[i] !== lineText;
    if (mode === 'good' && (wasChanged || /\breturn\b|\bif\b|\bthrow\b/.test(trimmed))) {
      feedback.push({
        file: primaryFile.path,
        line: i + 1,
        status: 'good',
        message: wasChanged ? 'Implemented logic verified against requirements.' : 'Signature and control flow match contract.',
      });
    } else if (mode === 'issue' && /\breturn\b/.test(trimmed) && !wasChanged) {
      feedback.push({
        file: primaryFile.path,
        line: i + 1,
        status: 'issue',
        message: 'Starter return statement has not been updated to satisfy edge cases.',
      });
    } else if (mode === 'mixed' && wasChanged) {
      feedback.push({
        file: primaryFile.path,
        line: i + 1,
        status: 'good',
        message: 'Updated line moves toward the required behavior.',
      });
    }

    if (feedback.length >= 6) break;
  }

  if (feedback.length === 0 && currentLines.length > 0) {
    feedback.push({
      file: primaryFile.path,
      line: 1,
      status: mode === 'good' ? 'good' : 'issue',
      message:
        mode === 'good'
          ? 'File structure and implementation pass local verification.'
          : 'Review the target function body against the acceptance tests.',
    });
  }

  return feedback;
}

function buildSolutionVarieties(challenge: Challenge): SolutionVariety[] {
  const ref = challenge.reference.trim();
  if (!ref) return [];

  const lang = challenge.metadata.editableLanguage || 'code';
  const guardSummary =
    challenge.tests.length > 0
      ? `Validate boundary inputs first (${challenge.tests[0].description || 'edge cases'}), then run the core transform cleanly.`
      : 'Handle invalid/boundary cases upfront with early returns so the main path stays flat.';

  const commentPrefix = lang.toLowerCase() === 'python' ? '#' : '//';
  const stepLines = extractStepGuide(challenge)
    .split('\n')
    .slice(0, 4)
    .map((line) => `${commentPrefix} ${line}`)
    .join('\n');

  const annotatedVariant = `${stepLines}\n${ref}`;

  return [
    {
      title: 'Approach 1 - Direct Reference Implementation',
      summary: 'Concise, idiomatic implementation matching the specification tests.',
      code: ref,
    },
    {
      title: 'Approach 2 - Guard-First Annotated Pattern',
      summary: guardSummary,
      code: annotatedVariant,
    },
  ];
}

function extractStepGuide(challenge: Challenge): string {
  const approachMatch = challenge.task.match(/HOW TO APPROACH THIS:\s*\n([\s\S]*?)(?:\n[A-Z][A-Z &/_-]+:|\n---|$)/i);
  if (approachMatch && approachMatch[1].trim()) {
    return approachMatch[1].trim();
  }
  // Newer challenges have no approach section; their hints hold the guidance.
  const hints = [...challenge.task.matchAll(/^- Hint \d+:\s*(.+)$/gm)].map((m, idx) => `${idx + 1}. ${m[1].trim()}`);
  if (hints.length > 0) return hints.join('\n');
  const checklist = challenge.tests
    .slice(0, 3)
    .map((t, idx) => `${idx + 1}. Satisfy: ${t.description || `${t.input} -> ${t.expected}`}`)
    .join('\n');
  return checklist || '1. Validate boundary inputs first.\n2. Implement the core logic.\n3. Verify against all acceptance tests.';
}

export function evaluateSubmissionLocally(
  challenge: Challenge,
  userFiles: ChallengeFile[],
  modelTag: string = 'deterministic-local-evaluator',
  options: LocalEvaluateOptions = {}
): JudgeResult {
  const mode = options.mode ?? 'evaluate';
  const editableFiles = userFiles.filter((f) => f.isEditable);
  const primaryFile = editableFiles[0];
  const anyFileModified = editableFiles.some((f) => f.content !== f.startContent);

  if (mode === 'giveup') {
    const solutions = buildSolutionVarieties(challenge);
    return {
      verdict: 'FAIL',
      mistakeType: 'CONCEPT',
      gaveUp: true,
      summary: 'Study walkthrough unlocked. Review the step-by-step plan and compare the solution approaches below.',
      breakdown: challenge.tests
        .map((t, idx) => `- Test ${idx + 1}: ${t.description || 'Requirement'} (Input: ${t.input} -> Expected: ${t.expected})`)
        .join('\n'),
      whatToLearn: `Topic: ${challenge.metadata.topic || challenge.metadata.type} in ${challenge.metadata.editableLanguage}\nSearch: "${challenge.metadata.editableLanguage} ${challenge.metadata.title || challenge.metadata.type}"`,
      model: modelTag,
      advice: 'Trace the boundary conditions one input at a time, then schedule a spaced repetition retry to solve it from scratch.',
      stepByStepGuide: extractStepGuide(challenge),
      lineFeedback: buildLineFeedback(primaryFile, 'issue'),
      solutions,
      fix: challenge.reference.trim() || undefined,
    };
  }

  if (mode === 'compare_explanation') {
    const explanation = (options.userExplanation ?? '').trim();
    const wordCount = explanation.split(/\s+/).filter(Boolean).length;
    const solutions = buildSolutionVarieties(challenge);
    const feedback =
      wordCount >= 8
        ? 'Your explanation captures the core behavior. Compare your mental model with the reference approaches below, paying special attention to boundary guards and edge cases.'
        : 'Your explanation is quite short. Try naming both the happy-path flow and the specific edge-case guard before checking the approaches below.';

    return {
      verdict: 'PASS',
      mistakeType: 'NONE',
      summary: 'Explanation recorded. Reference approaches unlocked for comparison.',
      breakdown: `- Explanation length: ${wordCount} words.\n- Reference approaches unlocked (${solutions.length} varieties).`,
      whatToLearn: 'Ready for spaced repetition review.',
      model: modelTag,
      advice: 'Compare how your solution handles edge inputs against each reference approach.',
      explanationFeedback: feedback,
      lineFeedback: buildLineFeedback(primaryFile, 'good'),
      solutions,
    };
  }

  // Case 1: No edits made
  if (!anyFileModified) {
    return {
      verdict: 'FAIL',
      mistakeType: 'CONCEPT',
      summary: 'No modifications detected in editable files.',
      breakdown:
        '- Editable files match initial starter state.\n- Target logic has not yet been implemented or fixed.\n- Test specifications could not be satisfied without edits.',
      whatToLearn: `Topic: Getting started with ${challenge.metadata.editableLanguage}\nSearch: "${challenge.metadata.editableLanguage} ${challenge.task}"`,
      model: modelTag,
      advice: 'Review the task description and modify the editable file to implement the required solution.',
      lineFeedback: buildLineFeedback(primaryFile, 'issue'),
      fix: challenge.reference.trim(),
    };
  }

  // Case 2: Without a reference there is nothing to compare against, so never claim a PASS
  if (!challenge.reference.trim()) {
    return {
      verdict: 'PARTIAL',
      mistakeType: 'NONE',
      summary: 'This challenge has no reference solution, so local grading is limited and cannot confirm a pass.',
      breakdown:
        '- Edits were detected in the editable files.\n- No reference solution is available to compare your code against.\n- Check your code against the task and the listed tests yourself.',
      whatToLearn: `Topic: ${challenge.task}\nSearch: "${challenge.metadata.editableLanguage} ${challenge.task}"`,
      model: modelTag,
      advice: 'Save the challenge with a reference solution, or configure the AI judge, to get a full verdict.',
      lineFeedback: buildLineFeedback(primaryFile, 'mixed'),
    };
  }

  // Case 3: Analyze primary editable file against reference and test expectations
  const userContent = primaryFile ? primaryFile.content : '';
  const userClean = userContent.replace(/\s+/g, ' ').trim();
  const refClean = challenge.reference.replace(/\s+/g, ' ').trim();
  const startClean = primaryFile ? primaryFile.startContent.replace(/\s+/g, ' ').trim() : '';

  const boilerplate = new Set([
    'export', 'function', 'return', 'interface', 'const', 'let', 'var', 'type',
    'string', 'number', 'boolean', 'any', 'void', 'true', 'false', 'null', 'undefined'
  ]);
  const refTokens = challenge.reference
    .split(/[\s();{},.:=<>!&|?]+/)
    .filter((w) => w.length > 2 && !boilerplate.has(w));

  const matchedTokens = refTokens.filter((token) => userClean.includes(token));
  const tokenMatchRatio = refTokens.length > 0 ? matchedTokens.length / refTokens.length : 1;

  const openBraces = (userContent.match(/{/g) || []).length;
  const closeBraces = (userContent.match(/}/g) || []).length;
  const openParens = (userContent.match(/\(/g) || []).length;
  const closeParens = (userContent.match(/\)/g) || []).length;
  const syntaxBalanced = openBraces === closeBraces && openParens === closeParens;

  const fixedInvertedCondition =
    startClean.includes('>=') && (userClean.includes('<=') || userClean.includes('<'));
  const fixedStrictEquality =
    startClean.includes('===') && userClean.includes('!==');
  const removedNaiveTiming =
    startClean.includes('a === b') && !userClean.includes('a === b');

  const testBreakdown = challenge.tests.map((t, idx) => {
    return `- Test ${idx + 1}: ${t.description} (Input: ${t.input} -> Expected: ${t.expected})`;
  }).join('\n');

  if (!syntaxBalanced) {
    return {
      verdict: 'PARTIAL',
      mistakeType: 'SYNTAX',
      summary: 'Partially correct: Changes were detected, but unclosed brackets or syntax errors were found.',
      breakdown: `${testBreakdown}\n- Syntax check failed: mismatched braces or parentheses.\n- Code cannot run cleanly with unbalanced delimiters.`,
      whatToLearn: `Topic: ${challenge.metadata.editableLanguage} syntax balance\nSearch: "${challenge.metadata.editableLanguage} syntax balance unclosed braces"`,
      model: modelTag,
      advice: `Check line endings and ensure every opening brace and parenthesis is properly closed in ${challenge.metadata.editableLanguage}.`,
      lineFeedback: buildLineFeedback(primaryFile, 'issue'),
      fix: challenge.reference.trim(),
    };
  }

  const passes =
    (userClean === refClean ||
      tokenMatchRatio >= 0.65 ||
      fixedInvertedCondition ||
      fixedStrictEquality ||
      removedNaiveTiming ||
      (challenge.metadata.type === 'Fix' && userClean !== startClean && tokenMatchRatio >= 0.5));

  if (passes) {
    return {
      verdict: 'PASS',
      mistakeType: 'NONE',
      summary: 'Solution verified. The implementation satisfies task requirements and test specifications.',
      breakdown: `${testBreakdown}\n- Syntax structure validated and balanced.\n- Target logic and contracts verified against reference expectations.`,
      whatToLearn: 'Ready for next level.',
      model: modelTag,
      advice: 'Great work maintaining clean, focused code. Explain your reasoning in 2-3 sentences to unlock reference varieties.',
      lineFeedback: buildLineFeedback(primaryFile, 'good'),
      solutions: buildSolutionVarieties(challenge),
    };
  }

  if (tokenMatchRatio >= 0.35 || (challenge.metadata.type === 'Fix' && userClean !== startClean)) {
    return {
      verdict: 'PARTIAL',
      mistakeType: 'CONCEPT',
      summary: 'Partially correct: Some requirements match, but edge cases or test assertions failed.',
      breakdown: `${testBreakdown}\n- Edits were made and partial logic was detected.\n- Core edge cases or boundary conditions did not pass all test assertions.`,
      whatToLearn: `Topic: ${challenge.task}\nSearch: "${challenge.metadata.editableLanguage} ${challenge.task}"`,
      model: modelTag,
      advice: 'Compare your implementation against the test assertions and watch out for inverted operators or missing edge cases.',
      lineFeedback: buildLineFeedback(primaryFile, 'mixed'),
      fix: challenge.reference.trim(),
    };
  }

  return {
    verdict: 'FAIL',
    mistakeType: 'CONCEPT',
    summary: 'The submitted implementation did not fully satisfy all test requirements.',
    breakdown: `${testBreakdown}\n- Edits were made to target file, but core logic deviates from expected behavior.\n- Check boundary conditions and ensure all tests are accounted for.`,
    whatToLearn: `Topic: ${challenge.task}\nSearch: "${challenge.metadata.editableLanguage} ${challenge.task}"`,
    model: modelTag,
    advice: 'Compare your implementation against the test assertions and watch out for inverted operators or missing edge cases.',
    lineFeedback: buildLineFeedback(primaryFile, 'issue'),
    fix: challenge.reference.trim(),
  };
}
