import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { AI_KEY_PREFIX, isAiKeyRemembered, loadAiKey, saveAiKey } from '../lib/storage/ai-key';
import { clearUserLocalData } from '../lib/storage/clear-user-data';
import { reportChallengeSchema } from '../lib/challenges/schemas';

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

async function main() {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.AI_API_KEY = 'test-key-not-real';
  let aiCalls = 0;
  globalThis.fetch = (async () => {
    aiCalls++;
    return new Response('{}', { status: 500 });
  }) as typeof fetch;

  const { POST } = await import('../app/api/judge/route');
  const judge = (body: unknown) =>
    POST(new NextRequest('http://localhost/api/judge', { method: 'POST', body: JSON.stringify(body) }));
  const challenge = validateRawChallenge(SAMPLE_CHALLENGES[0].raw).challenge!;
  const userFiles = challenge.files;

  // Malformed bodies are the caller's mistake, not a server error
  assert.equal((await judge(null)).status, 400);
  assert.equal((await judge({ challenge: { ...challenge, tests: [null] }, userFiles })).status, 400);
  assert.equal((await judge({ challenge: { ...challenge, reference: 5 }, userFiles })).status, 400);

  // Text hidden in fields other than task and code cannot reach the paid AI
  const huge = 'x'.repeat(300_001);
  assert.equal((await judge({ challenge: { ...challenge, reference: huge }, userFiles })).status, 413);
  assert.equal(
    (await judge({ challenge: { ...challenge, tests: [{ input: huge, expected: '' }] }, userFiles })).status,
    413
  );
  assert.equal(aiCalls, 0, 'rejected requests never call the AI');

  // A user's own key: only that key reaches Google, it is never logged, and it never falls back to the site's key
  const ownKey = 'own-gemini-key-for-tests-only';
  const judgeWithKey = (key: string) =>
    POST(new NextRequest('http://localhost/api/judge', {
      method: 'POST',
      headers: { 'x-user-ai-key': key },
      body: JSON.stringify({ challenge, userFiles, mode: 'evaluate' }),
    }));
  assert.equal((await judgeWithKey('bad key')).status, 400);
  const sentKeys = new Set<string | null>();
  let googleReply = () => new Response('{}', { status: 429 });
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    sentKeys.add(new Headers(init?.headers).get('x-goog-api-key'));
    return googleReply();
  }) as typeof fetch;
  const logged: string[] = [];
  const realConsole = { warn: console.warn, error: console.error, log: console.log };
  console.warn = console.error = console.log = (...args: unknown[]) => void logged.push(args.map(String).join(' '));
  try {
    const limited = await judgeWithKey(ownKey);
    assert.equal(limited.status, 429);
    assert.match((await limited.json()).error, /Your Gemini key has reached its Google limit/);
    googleReply = () => new Response('{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', { status: 400 });
    const rejected = await judgeWithKey(ownKey);
    assert.equal(rejected.status, 400);
    const rejectedText = await rejected.text();
    assert.match(rejectedText, /did not accept your Gemini key/);
    assert.ok(!rejectedText.includes(ownKey), 'the key is never echoed back');
    googleReply = () => { throw new Error('network down'); };
    await judgeWithKey(ownKey);
    const keyRoute = await import('../app/api/ai-key/route');
    const testKey = () =>
      keyRoute.POST(new NextRequest('http://localhost/api/ai-key', { method: 'POST', headers: { 'x-user-ai-key': ownKey } }));
    assert.equal((await testKey()).status, 503);
    googleReply = () => new Response('{}', { status: 200 });
    assert.equal((await testKey()).status, 200);
  } finally {
    Object.assign(console, realConsole);
  }
  assert.deepEqual([...sentKeys], [ownKey], 'only the user key is sent to Google');
  assert.ok(!logged.join('\n').includes(ownKey), 'the key is never logged');

  // The key is separate per account and removed on sign-out
  const makeStorage = () => {
    const store = new Map<string, string>();
    return {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() { return store.size; },
    };
  };
  const local = makeStorage();
  const session = makeStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: session, configurable: true });
  const slot = `${AI_KEY_PREFIX}user-1`;
  saveAiKey('user-1', ownKey, false);
  assert.equal(loadAiKey('user-1'), ownKey);
  assert.equal(local.getItem(slot), null, 'by default the key goes when the tab closes');
  assert.equal(loadAiKey('user-2'), '');
  saveAiKey('user-1', ownKey, true);
  assert.equal(isAiKeyRemembered('user-1'), true);
  assert.equal(session.getItem(slot), null);
  saveAiKey('user-1', ownKey, false);
  assert.equal(local.getItem(slot), null, 'choosing not to remember clears the remembered copy');
  local.setItem(slot, ownKey);
  clearUserLocalData();
  assert.equal(loadAiKey('user-1'), '');

  // Leaving the workspace clears the last verdict, so it never shows on (or is saved for) the next challenge
  const studio = read('src/app/studio/StudioPage.tsx');
  const leave = studio.slice(studio.indexOf('Next.js keeps this page in memory'), studio.indexOf('[challengeIdParam, builtinParam'));
  for (const reset of ['setActiveChallenge(null)', 'setJudgeResult(null)', "setRightTab('task')", 'setIsChallengeOwner(false)']) {
    assert.ok(leave.includes(reset), `leaving the workspace runs ${reset}`);
  }

  // The daily allowance is spent before the AI is called
  const judgeSrc = read('src/app/api/judge/route.ts');
  assert.ok(judgeSrc.includes('if (userClient && !userKey)'), 'own keys skip the free allowance');
  assert.ok(judgeSrc.indexOf("rpc('consume_judge_use'") > 0);
  assert.ok(judgeSrc.indexOf("rpc('consume_judge_use'") < judgeSrc.indexOf('await fetch(targetUrl'));

  // Users cannot refund their own checks, and a refund follows only a Google failure
  const followUp = read('supabase/migrations/202612230003_invite_preview_refunds_and_creation_log.sql');
  assert.match(followUp, /revoke all on function public\.refund_judge_use\(uuid\) from public, anon, authenticated/);
  assert.match(judgeSrc, /userId && !userKey && !googleAnswered && !req\.signal\.aborted/);

  // An email-only invite previews the challenge only for that email
  assert.match(followUp, /lower\(u\.email\) = lower\(trim\(v_invite\.recipient_email\)\)/);
  const detail = read('src/app/api/challenges/[id]/route.ts');
  assert.match(detail, /hasRemainingUses && isForThisUser/);

  // Email links work in any browser, so none may depend on the browser that asked for them
  for (const file of fs.readdirSync(path.join(root, 'supabase/templates'))) {
    const html = read(`supabase/templates/${file}`);
    assert.ok(!html.includes('ConfirmationURL'), `${file} uses token_hash links`);
    assert.equal(html.split('token_hash={{ .TokenHash }}').length, 4, `${file} has the button, the link and its visible text`);
  }

  assert.equal(reportChallengeSchema.safeParse({ reason: 'spam' }).success, true);
  assert.equal(reportChallengeSchema.safeParse({ reason: 'nope' }).success, false);
  assert.equal(reportChallengeSchema.safeParse({ reason: 'spam', details: 'x'.repeat(501) }).success, false);

  console.log('predeploy-fixes: PASS');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
