// Regression checks for production bugs B1-B12 (draft loss, error verdicts, grading, routing, invites, env)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyDraft,
  clearDraft,
  draftStorageKey,
  loadDraft,
  localChallengeKey,
  saveDraft,
} from '../lib/storage/drafts';
import { Challenge, ChallengeFile } from '../lib/types/challenge';
import { evaluateSubmissionLocally } from '../lib/judge/local-evaluator';
import { getSiteUrl } from '../lib/env';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { TRACK_DEFINITIONS } from '../lib/prompts/master-prompt';
import { clearUserLocalData, SESSION_KEYS_CLEARED_ON_SIGN_OUT } from '../lib/storage/clear-user-data';

const projectRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

// Minimal in-memory localStorage for node
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
} as Storage;

const files: ChallengeFile[] = [
  { path: 'src/main.ts', content: 'export function f() {}', startContent: 'export function f() {}', isEditable: true },
  { path: 'src/types.ts', content: 'export type T = 1;', startContent: 'export type T = 1;', isEditable: false },
];
const challenge = {
  metadata: { track: 1, level: 1, type: 'Fix', language: 'TypeScript', editableLanguage: 'TypeScript', editableFiles: ['src/main.ts'] },
  task: 'Fix f',
  files,
  tests: [],
  reference: '',
} as unknown as Challenge;

function run() {
  console.log('--- Starting Production Bug Regression Tests ---');

  // B1: drafts are scoped per user and per challenge, and restore only editable files
  const keyA = draftStorageKey('abc', 'user-1');
  const keyB = draftStorageKey('abc', 'user-2');
  assert.notEqual(keyA, keyB, 'B1: draft key differs per user');
  assert.equal(draftStorageKey('abc', null), 'keepcoding_draft_v1:guest:abc', 'B1: signed-out drafts use guest scope');
  assert.equal(localChallengeKey(challenge), localChallengeKey({ ...challenge }), 'B1: local key is stable');
  assert.notEqual(localChallengeKey(challenge), localChallengeKey({ ...challenge, task: 'Other' }), 'B1: local key differs per pasted challenge');

  const edited = files.map((f) => (f.isEditable ? { ...f, content: 'export function f() { return 1; }' } : { ...f, content: 'tampered' }));
  assert.equal(saveDraft(keyA, edited), true, 'B1: saveDraft reports success');
  const saved = loadDraft(keyA);
  assert.deepEqual(saved, { 'src/main.ts': 'export function f() { return 1; }' }, 'B1: only editable files are stored');
  assert.equal(loadDraft(keyB), null, 'B1: another user does not see the draft');
  const restored = applyDraft(files, saved!);
  assert.ok(restored, 'B1: applyDraft returns restored files');
  assert.equal(restored![0].content, 'export function f() { return 1; }', 'B1: editable content restored');
  assert.equal(restored![0].startContent, 'export function f() {}', 'B1: start content kept so file shows as dirty');
  assert.equal(restored![1].content, 'export type T = 1;', 'B1: read-only file never restored');
  assert.equal(applyDraft(files, { 'src/main.ts': 'export function f() {}' }), null, 'B1: unchanged draft is not offered');
  store.set('bad', '{not json');
  assert.equal(loadDraft('bad'), null, 'B1: corrupt draft is ignored');
  clearDraft(keyA);
  assert.equal(loadDraft(keyA), null, 'B1: clearDraft removes draft');

  const hookSrc = read('src/hooks/useWorkspaceFiles.ts');
  assert.ok(hookSrc.includes("'beforeunload'"), 'B1: workspace hook registers beforeunload');
  assert.ok(/setTimeout\([\s\S]*?1000\)/.test(hookSrc), 'B1: autosave is debounced at 1s');
  const studioSrc = read('src/app/studio/StudioPage.tsx');
  assert.ok(studioSrc.includes("window.confirm('Restore your draft?')"), 'B1: studio asks to restore draft');
  assert.ok(/verdict === 'PASS' && currentDraft\) clearDraft/.test(studioSrc), 'B1: draft cleared on successful finish');

  // B2: judge errors are an error state with Retry, never a fake FAIL verdict saved to history
  const catchBlock = studioSrc.slice(studioSrc.indexOf('} catch (err: unknown) {'), studioSrc.indexOf('} finally {'));
  assert.ok(catchBlock.length > 0, 'B2: judge catch block found');
  assert.ok(!catchBlock.includes('setJudgeResult'), 'B2: catch block does not build a verdict');
  assert.ok(catchBlock.includes('setJudgeError'), 'B2: catch block sets error state');
  assert.ok(!studioSrc.includes("model: 'system-error'"), 'B2: fake system-error verdict removed');
  assert.ok(studioSrc.includes('handleSubmitToJudge(judgeError.files)') && studioSrc.includes('Retry'), 'B2: error state offers Retry');
  assert.ok(studioSrc.includes("typeof result.verdict !== 'string'"), 'B2: non-verdict response treated as error');

  // B3: an empty reference never produces PASS in the local evaluator
  for (const ref of ['', '   \n ']) {
    for (const code of ['export function f() { return 1; }', 'garbage', 'a <= b']) {
      const userFiles = files.map((f) => (f.isEditable ? { ...f, content: code } : f));
      const result = evaluateSubmissionLocally({ ...challenge, reference: ref }, userFiles);
      assert.notEqual(result.verdict, 'PASS', `B3: empty reference does not PASS for "${code}"`);
      assert.ok(result.summary.includes('no reference solution'), 'B3: user is told grading is limited');
    }
  }
  const withRef = evaluateSubmissionLocally(
    { ...challenge, reference: 'export function f() { return computeTotal(items); }' },
    files.map((f) => (f.isEditable ? { ...f, content: 'export function f() { return computeTotal(items); }' } : f))
  );
  assert.equal(withRef.verdict, 'PASS', 'B3: a matching reference still passes');

  // B4: URL params win; stored challenge and id come from the same source; a pasted challenge never inherits an id
  const storedIdBlock = studioSrc.slice(studioSrc.indexOf('const storedId ='), studioSrc.indexOf('const requestedId ='));
  assert.ok(!storedIdBlock.includes('challengeIdParam'), 'B4: stored id never falls back to the URL id');
  assert.ok(storedIdBlock.includes("pending !== null"), 'B4: stored id is read from the same source as the stored challenge');
  assert.ok(storedIdBlock.includes("removeItem('pending_challenge')"), 'B4: pending challenge is consumed once read');
  assert.ok(studioSrc.includes('// Precedence: URL params'), 'B4: precedence rule documented');
  const wizardSrc = read('src/app/prompt/PromptWizardPage.tsx');
  assert.ok(wizardSrc.includes("removeItem('pending_challenge_id')"), 'B4: pasted challenge drops stale library id');

  // B5: judge starts a missing attempt itself (idempotent) instead of rejecting shared links
  const judgeSrc = read('src/app/api/judge/route.ts');
  const missingAttempt = judgeSrc.slice(judgeSrc.indexOf('if (!attempt) {'), judgeSrc.indexOf('const admin = createSupabaseAdminClient();'));
  assert.ok(missingAttempt.includes(".from('challenge_attempts')") && missingAttempt.includes('.insert('), 'B5: judge inserts missing attempt');
  assert.ok(missingAttempt.includes("'23505'"), 'B5: duplicate attempt (refresh, double click) is tolerated');
  assert.ok(!missingAttempt.includes('createSupabaseAdminClient'), 'B5: attempt is inserted with the user client so RLS applies');
  assert.ok(!judgeSrc.includes("if (!attempt) return NextResponse.json({ error: 'Start this challenge"), 'B5: missing attempt no longer rejects outright');

  // B12: only the author creates invites, checked before any service-role call; bad body is a 400
  const invitesSrc = read('src/app/api/challenges/[id]/invites/route.ts');
  const postSrc = invitesSrc.slice(invitesSrc.indexOf('export async function POST'));
  const ownerCheck = postSrc.indexOf('if (challenge.owner_id !== user.id)');
  assert.ok(ownerCheck > 0, 'B12: owner check present in POST');
  assert.ok(postSrc.indexOf('createSupabaseAdminClient()') > ownerCheck, 'B12: service-role client created only after owner check');
  assert.ok(!postSrc.includes('isPublic'), 'B12: public challenges no longer bypass the author check');
  assert.ok(!postSrc.includes('request.json().catch(() => ({}))'), 'B12: body parse failure is not silently defaulted');
  assert.ok(/!body \|\| typeof body !== 'object' \|\| Array\.isArray\(body\)[\s\S]{0,200}status: 400/.test(postSrc), 'B12: null or non-object body returns 400');

  // B9: production never falls back to a localhost site URL; .env.example lists every variable src reads
  const env = process.env as Record<string, string | undefined>;
  const savedEnv = { NODE_ENV: env.NODE_ENV, NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL };
  const realConsoleError = console.error;
  try {
    env.NEXT_PUBLIC_SITE_URL = 'https://keepcoding.example/';
    env.NODE_ENV = 'production';
    assert.equal(getSiteUrl(), 'https://keepcoding.example', 'B9: configured site URL is used without trailing slash');
    delete env.NEXT_PUBLIC_SITE_URL;
    let logged = '';
    console.error = (msg: string) => { logged = msg; };
    assert.throws(() => getSiteUrl(), 'B9: missing site URL throws in production');
    assert.ok(logged.includes('NEXT_PUBLIC_SITE_URL is not set'), 'B9: missing site URL logs a clear error');
    console.error = realConsoleError;
    env.NODE_ENV = 'development';
    assert.equal(getSiteUrl(), 'http://localhost:3002', 'B9: localhost fallback in development only');
  } finally {
    console.error = realConsoleError;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
  }
  const envExample = read('.env.example');
  const srcFiles = (fs.readdirSync(path.join(projectRoot, 'src'), { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('__tests__'));
  const envVars = new Set<string>();
  for (const f of srcFiles) {
    for (const m of read(path.join('src', f)).matchAll(/process\.env\.([A-Z0-9_]+)/g)) envVars.add(m[1]);
  }
  envVars.delete('NODE_ENV');
  envVars.delete('NEXT_RUNTIME');
  assert.ok(envVars.has('AI_MODEL'), 'B9: env scan found AI_MODEL');
  for (const v of envVars) assert.ok(envExample.includes(v), `B9: .env.example lists ${v}`);
  assert.ok(!envVars.has('DATABASE_URL'), 'B9: unused DATABASE_URL read removed');
  for (const f of ['src/app/auth/actions.ts', 'src/app/api/mcp/route.ts', 'src/app/settings/agents/page.tsx']) {
    assert.ok(!read(f).includes("'http://localhost:3002'"), `B9: ${f} has no own localhost fallback`);
  }

  // B10: sign out clears app-owned challenge, history and draft keys, but keeps the task panel width preference
  const session = new Map<string, string>();
  (globalThis as unknown as { sessionStorage: Partial<Storage> }).sessionStorage = {
    removeItem: (k: string) => void session.delete(k),
  };
  for (const k of SESSION_KEYS_CLEARED_ON_SIGN_OUT) session.set(k, 'x');
  session.set('unrelated_session_key', 'keep');
  store.clear();
  store.set('keepcoding_history_v1', '[]');
  store.set(draftStorageKey('abc', 'user-1'), '{}');
  store.set(draftStorageKey('local:xyz', null), '{}');
  store.set('keepcoding.taskPanelWidth', '420');
  clearUserLocalData();
  assert.deepEqual(Array.from(session.keys()), ['unrelated_session_key'], 'B10: workspace session keys cleared');
  assert.deepEqual(Array.from(store.keys()), ['keepcoding.taskPanelWidth'], 'B10: history and drafts cleared, panel width kept');
  for (const f of ['src/components/navigation/AppNav.tsx', 'src/components/marketing/MarketingNav.tsx']) {
    assert.ok(/handleSignOut\(\) \{\s*clearUserLocalData\(\);/.test(read(f)), `B10: ${f} clears local data on sign out`);
  }

  // B11: preview never consumes an invite use; only accepting does (rule documented next to the code)
  const inviteTokenSrc = read('src/app/api/invites/[token]/route.ts');
  assert.ok(inviteTokenSrc.includes('Invite use rule: previewing'), 'B11: invite use rule documented');
  const inviteGet = inviteTokenSrc.slice(0, inviteTokenSrc.indexOf('export async function POST'));
  assert.ok(!inviteGet.includes('uses_count = ') && !inviteGet.includes('.update('), 'B11: invite preview is read-only');
  const acceptSql = read('supabase/migrations/202612120001_atomic_invite_accept.sql');
  assert.ok(/from public\.challenge_invites[\s\S]*?for update;/.test(acceptSql), 'B11: accept locks the invite row');
  assert.ok(/if v_inserted_id is not null then\s*update public\.challenge_invites/.test(acceptSql), 'B11: use counted only for a new enrollment');
  assert.ok(acceptSql.includes('p_user_id is distinct from v_uid'), 'B11: caller cannot enroll another user');
  assert.ok(acceptSql.indexOf('from public.challenge_access') < acceptSql.indexOf('reached its maximum usage limit'), 'B11: existing members are not blocked by the limit');

  // B6: Share is only offered for saved challenges and never builds a fake builtin id
  const studioNow = read('src/app/studio/StudioPage.tsx');
  assert.ok(studioNow.includes('onShare={activeChallengeId ? () => setInviteOpen(true) : undefined}'), 'B6: Share hidden without a saved id');
  assert.ok(!studioNow.includes('`builtin:${activeChallenge.metadata.track}'), 'B6: fake builtin share id removed');

  // B7: only tracks with built-in challenges are links; the rest show plain "Coming soon" text
  const builtinTracks = new Set(SAMPLE_CHALLENGES.map((c) => c.track));
  assert.ok(builtinTracks.size > 0 && builtinTracks.size < Object.keys(TRACK_DEFINITIONS).length, 'B7: some tracks have no built-in challenges');
  const trackGridSrc = read('src/components/marketing/TrackGrid.tsx');
  assert.ok(trackGridSrc.includes('availableTracks.includes(track.id) ? ('), 'B7: link rendered only for available tracks');
  assert.ok(trackGridSrc.includes('Coming soon') && !/Coming soon[\s\S]{0,40}rounded-full/.test(trackGridSrc), 'B7: Coming soon is plain text, no pill');
  assert.ok(read('src/app/page.tsx').includes('SAMPLE_CHALLENGES.map((c) => c.track)'), 'B7: available tracks derived from built-in data on the server');

  // B8: README lists every migration, in filename (apply) order
  const readme = read('README.md');
  const migrations = fs.readdirSync(path.join(projectRoot, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
  let lastIndex = -1;
  for (const m of migrations) {
    const idx = readme.indexOf(`supabase/migrations/${m}`);
    assert.ok(idx > lastIndex, `B8: README lists ${m} in order`);
    lastIndex = idx;
  }

  console.log('--- Production Bug Regression Tests: All checks passed! ---');
}

run();
