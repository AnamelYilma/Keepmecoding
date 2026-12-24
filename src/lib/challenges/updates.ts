import { normalizeSources } from '@/lib/challenges/library';
import type { PatchChallengeInput } from '@/lib/challenges/schemas';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import type { Challenge } from '@/lib/types/challenge';

type BuildResult =
  | { ok: true; challenge: Record<string, unknown>; solution: Record<string, unknown> }
  | { ok: false; error: string; validationErrors?: string[] };

/** Turns a validated edit into the database columns to change. Used by the author and the admin routes. */
export function buildChallengeUpdates(input: PatchChallengeInput): BuildResult {
  const challenge: Record<string, unknown> = {};
  const solution: Record<string, unknown> = {};

  if (input.sources !== undefined) {
    const sources = normalizeSources(input.sources);
    if (!sources) return { ok: false, error: 'Provide valid HTTP or HTTPS source links.' };
    solution.source_urls = sources;
  }
  if (input.explanation !== undefined) solution.author_explanation = input.explanation;

  if (input.title !== undefined) challenge.title = input.title;
  if (input.summary !== undefined) challenge.summary = input.summary;
  if (input.topic !== undefined) challenge.topic = input.topic;
  if (input.reason !== undefined) challenge.reason = input.reason;
  if (input.learningGoal !== undefined) challenge.learning_goal = input.learningGoal;
  if (input.visibility !== undefined) challenge.visibility = input.visibility;

  if (input.rawText !== undefined) {
    const validation = validateRawChallenge(input.rawText);
    if (!validation.valid || !validation.challenge) {
      return { ok: false, error: 'The challenge format needs correction.', validationErrors: validation.errors };
    }
    const { reference, ...solverChallenge } = validation.challenge;
    if (!reference.trim() || !validation.challenge.metadata.editableLanguage?.trim()) {
      return { ok: false, error: 'Challenge is missing a language or reference solution.' };
    }
    challenge.language = validation.challenge.metadata.editableLanguage.trim();
    challenge.track = validation.challenge.metadata.track;
    challenge.level = validation.challenge.metadata.level;
    challenge.challenge_type = validation.challenge.metadata.type;
    challenge.challenge = solverChallenge;
    solution.reference_solution = reference;
  }
  return { ok: true, challenge, solution };
}

/** The opposite of parseChallenge: the tagged text of a saved challenge, so it can be edited. */
export function challengeToRawText(challenge: Omit<Challenge, 'reference'>, reference: string): string {
  const { metadata, files, tests } = challenge;
  const lines = [
    '---METADATA---',
    `track: ${metadata.track}`,
    `level: ${metadata.level}`,
    `type: ${metadata.type}`,
    ...(metadata.topic ? [`topic: ${metadata.topic}`] : []),
    ...(metadata.title ? [`title: ${metadata.title}`] : []),
    ...(metadata.summary ? [`summary: ${metadata.summary}`] : []),
    `editableLanguage: ${metadata.editableLanguage}`,
    `editableFiles: ${metadata.editableFiles.join(', ')}`,
    '',
    '---TASK---',
    challenge.task,
    '',
  ];
  for (const file of files) {
    lines.push(file.isAnswerFile ? `---ANSWER_FILE: ${file.path}---` : `---FILE: ${file.path}---`, file.startContent, '');
  }
  lines.push('---TESTS---');
  // The Input/Expected form holds one line per value; JSON keeps everything else exact.
  const oneLine = tests.every((test) => [test.input, test.expected, test.description ?? ''].every((text) => !text.includes('\n')));
  if (oneLine) {
    for (const test of tests) {
      lines.push(`Input: ${test.input}`, `Expected: ${test.expected}`);
      if (test.description !== undefined) lines.push(`Description: ${test.description}`);
      lines.push('');
    }
  } else {
    lines.push(JSON.stringify(tests, null, 2), '');
  }
  if (challenge.testCode) lines.push('---TEST_CODE---', challenge.testCode, '');
  lines.push('---REFERENCE---', reference);
  return lines.join('\n');
}
