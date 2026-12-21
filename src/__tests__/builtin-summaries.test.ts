import assert from 'node:assert/strict';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import {
  extractBuiltInSummary,
  filterBuiltInItems,
  getBuiltInCatalogItems,
} from '../lib/challenges/libraryQuery';

const STRUCTURAL_LABEL = /^(ACTION|GOAL|TASK|REAL-LIFE STORY|CURRENT VS EXPECTED BEHAVIOR|BUSINESS LOGIC|LEARN FIRST)\s*:?/i;
const SECRET_SECTIONS = /---(TESTS|SOLUTION|REFERENCE)/i;

function run() {
  console.log('--- Starting Built-in Summary Tests ---');

  // 1. Every built-in gets a meaningful summary: no structural label, no list marker, no test or solution text.
  const items = getBuiltInCatalogItems();
  assert.equal(items.length, SAMPLE_CHALLENGES.length, 'every sample challenge must parse into the catalog');
  for (const item of items) {
    assert.ok(item.summary.length >= 20, `${item.id}: summary too short: "${item.summary}"`);
    assert.ok(item.summary.length <= 221, `${item.id}: summary too long`);
    assert.doesNotMatch(item.summary, STRUCTURAL_LABEL, `${item.id}: summary starts with a label`);
    assert.doesNotMatch(item.summary, /^[-*•]\s/, `${item.id}: summary keeps a list marker`);
    assert.doesNotMatch(item.summary, SECRET_SECTIONS, `${item.id}: summary leaks a hidden section`);
    assert.notEqual(item.summary.trim(), 'ACTION:', `${item.id}: summary is the old ACTION: label`);
  }
  console.log(`✓ ${items.length} built-in summaries are meaningful`);

  // 2. Authored metadata summaries are kept whole, including a second sentence.
  for (const sample of SAMPLE_CHALLENGES) {
    const parsed = validateRawChallenge(sample.raw).challenge;
    const authored = parsed?.metadata.summary?.trim();
    if (!authored || authored.length > 220) continue;
    const item = items.find((i) => i.id === `builtin:${sample.id}`);
    assert.equal(item?.summary, authored.replace(/\s+/g, ' '), `${sample.id}: authored summary changed`);
  }
  assert.equal(
    extractBuiltInSummary('GOAL:\n- ignored', 'Two people edit one record. Build a version check.'),
    'Two people edit one record. Build a version check.'
  );
  console.log('✓ authored summaries stay unchanged');

  // 3. GOAL fallback: first sentence, list markers removed, identifiers kept.
  assert.equal(
    extractBuiltInSummary('ACTION:\nBUILD\n\nGOAL:\n- Write isTokenExpired. It answers one question.\n\nBUSINESS LOGIC:\n- x'),
    'Write isTokenExpired.'
  );
  assert.equal(
    extractBuiltInSummary('GOAL:\nBuild a slug helper that uses Number.isFinite checks.\nCURRENT VS EXPECTED BEHAVIOR:\n- y'),
    'Build a slug helper that uses Number.isFinite checks.'
  );
  // Multiline goal without a full stop joins into one line.
  assert.equal(
    extractBuiltInSummary('GOAL:\n  - Parse page input\n  - and clamp the limit\n\nNEXT:\n- z'),
    'Parse page input and clamp the limit'
  );
  // Inline goal on the heading line.
  assert.equal(extractBuiltInSummary('GOAL: Store entries with an expiry.\nNOTES:\n- a'), 'Store entries with an expiry.');
  console.log('✓ GOAL fallback extracts the first goal sentence');

  // 4. Missing, heading-only and whitespace-only goals return '' so the UI omits the line.
  assert.equal(extractBuiltInSummary('ACTION:\nBUILD\n\nREAL-LIFE STORY:\n- story'), '');
  assert.equal(extractBuiltInSummary('GOAL:\n\nCURRENT VS EXPECTED BEHAVIOR:\n- x'), '');
  assert.equal(extractBuiltInSummary('GOAL:\n   \n\t\n'), '');
  assert.equal(extractBuiltInSummary('', '   '), '');
  console.log('✓ missing goals return an empty summary');

  // 5. Long text is cut on a word boundary with an ellipsis.
  const long = extractBuiltInSummary(`GOAL:\n${'word '.repeat(80)}`);
  assert.ok(long.endsWith('…') && long.length <= 221, 'long goal must be cut');
  console.log('✓ long goals are shortened');

  // 6. Search matches meaningful summary terms, and the old label no longer matches everything.
  const base = { topic: '', language: '', level: undefined, type: '', visibility: 'all' as const };
  const slug = filterBuiltInItems(items, { ...base, q: 'slug' });
  assert.ok(slug.length >= 5, 'search for "slug" should find the slug drills in every language');
  const actionHits = filterBuiltInItems(items, { ...base, q: 'action:' });
  assert.equal(actionHits.length, 0, 'the structural label must not be searchable');
  console.log('✓ search uses meaningful summary text');

  console.log('--- Built-in Summary Tests Passed ---');
}

run();
