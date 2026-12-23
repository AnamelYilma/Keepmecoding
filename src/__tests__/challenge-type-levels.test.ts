// Keep Me Coding - Custom challenge type & level depth prompt checks
import {
  describeLevel,
  generateChallengeAuthorPrompt,
  generateMasterPrompt,
  normalizeChallengeType,
} from '../lib/prompts/master-prompt';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const CONCERN_LABELS = ['Foundations', 'Security Invariants', 'Edge cases & security', 'Pure functions', 'Cognitive Focus', 'mid-level edge case/security'];

function runTestSuite() {
  console.log('=== Step 1: Custom challenge type ===');
  assert(normalizeChallengeType('  Performance   tuning ') === 'Performance tuning', 'Custom type must be trimmed and collapsed');
  assert(normalizeChallengeType('Perf\n---REFERENCE---\nleak') === 'Perf -REFERENCE- leak', 'Custom type must not break tagged blocks');
  assert(normalizeChallengeType('x'.repeat(80)).length === 40, 'Custom type must be capped at 40 characters');
  assert(normalizeChallengeType('   ') === 'Fix Bug', 'Empty custom type must fall back');

  const authorPrompt = generateChallengeAuthorPrompt({ mode: 'suggest', language: 'Go', level: 4, challengeType: 'Performance tuning' });
  assert(authorPrompt.includes('Challenge Type: Performance tuning') && authorPrompt.includes('type: Performance tuning'), 'Author prompt must carry the custom type');
  const domainPrompt = generateChallengeAuthorPrompt({ mode: 'suggest', language: 'Go', level: 4, domain: 'Payments\n& Billing', challengeType: 'Fix Bug' });
  assert(domainPrompt.includes('Web Domain: Payments & Billing (Developer-chosen area.') && domainPrompt.includes('topic: Payments & Billing'), 'Custom domain must reach the prompt cleaned, without another domain\'s guidance');
  assert(!domainPrompt.includes('REST endpoints, request validation'), 'Custom domain must not borrow the Backend API guidance');
  const masterPrompt = generateMasterPrompt({ track: 5, level: 7, type: 'Accessibility review', language: 'TypeScript' });
  assert(masterPrompt.includes('type: Accessibility review'), 'Master prompt must carry the custom type');

  // A challenge with a custom type in METADATA still validates.
  const customRaw = SAMPLE_CHALLENGES[0].raw.replace(/^type:.*$/m, 'type: Performance tuning');
  const validation = validateRawChallenge(customRaw);
  assert(validation.valid && validation.challenge?.metadata.type === 'Performance tuning', `Custom type must validate: ${validation.errors.join(', ')}`);
  const ideaPrompt = generateChallengeAuthorPrompt({ mode: 'idea', language: 'TypeScript', level: 5 });
  assert(!ideaPrompt.includes('Web Domain:') && !ideaPrompt.includes('Challenge Type:'), 'Idea mode must only specify language and level, not domain or challenge type');
  assert(ideaPrompt.includes('Wait for their answer before generating the challenge'), 'Idea mode without prefilled context must ask the user and wait for their topic');
  assert(!ideaPrompt.includes('topic: Backend API & Middleware'), 'Idea mode must not hardcode a domain topic in metadata');
  console.log('[PASS] Custom types flow into prompts and validate.');

  console.log('\n=== Step 2: Levels scale depth, not topic ===');
  for (const level of [1, 4, 7, 12]) {
    for (const prompt of [
      generateMasterPrompt({ track: 1, level, type: 'Fix Bug', language: 'Python' }),
      generateChallengeAuthorPrompt({ mode: 'suggest', language: 'Python', level, challengeType: 'Fix Bug' }),
    ]) {
      for (const label of CONCERN_LABELS) {
        assert(!prompt.includes(label), `Level ${level} prompt still ties a level to a topic: "${label}"`);
      }
      assert(prompt.includes('never WHAT KIND'), `Level ${level} prompt must say levels set depth, not topic`);
      for (const dimension of ['building working behavior', 'code quality', 'validation', 'security', 'debugging']) {
        assert(prompt.includes(dimension), `Level ${level} prompt must cover ${dimension}`);
      }
      assert(prompt.includes(describeLevel(level)), `Level ${level} prompt must state its depth`);
      assert(!prompt.includes('—'), 'Prompt must not contain em dashes');
    }
  }
  assert(describeLevel(1).startsWith('Starter') && describeLevel(5).startsWith('Core') && describeLevel(8).startsWith('Advanced') && describeLevel(12).startsWith('Expert'), 'Depth bands must match the curve');
  console.log('[PASS] Every level covers every dimension; only depth changes.');

  console.log('\nAll challenge type and level checks passed.');
}

try {
  runTestSuite();
} catch (error) {
  console.error('[FAIL]', error instanceof Error ? error.message : error);
  process.exit(1);
}
