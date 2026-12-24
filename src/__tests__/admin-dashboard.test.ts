// Runs the real admin and tracking routes against a local stand-in for Supabase.
// The database rules themselves live in supabase/migrations/202612240001_admin_dashboard.sql.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { NextRequest } from 'next/server';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { parseChallenge } from '../lib/parser/challenge-parser';
import { challengeToRawText } from '../lib/challenges/updates';
import { guestKey, isBot } from '../lib/tracking';

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

const ADMIN = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const OTHER_ADMIN = '33333333-3333-4333-8333-333333333333';
const CHALLENGE = '44444444-4444-4444-8444-444444444444';

let signedInAs: string | null = null;
let publicChallenge = true;
const calls: { target: string; body: Record<string, unknown> }[] = [];

function reply(method: string, url: string, body: Record<string, unknown>): [number, unknown] {
  if (url === '/auth/v1/user') return signedInAs ? [200, { id: signedInAs, email: 'person@example.test' }] : [401, { code: 'bad_jwt' }];
  if (url.startsWith('/auth/v1/admin/users/')) return [200, { id: url.split('/').pop() }];
  if (url.startsWith('/rest/v1/admin_actions')) return [201, null];
  const fn = url.match(/\/rpc\/(\w+)/)?.[1];
  if (fn === 'is_site_admin') return [200, signedInAs === ADMIN];
  if (fn === 'admin_list_users') {
    const id = body.p_user_id;
    const items = id === USER || id === ADMIN || id === OTHER_ADMIN ? [{ id, email: 'target@example.test', name: 'Target', is_admin: id !== USER }] : [];
    return [200, { total: items.length, items }];
  }
  if (fn === 'admin_update_challenge' || fn === 'admin_delete_challenge' || fn === 'admin_resolve_reports') return [200, publicChallenge];
  if (fn) return [200, null];
  if (url.startsWith('/rest/v1/challenges')) return [200, []];
  return [404, {}];
}

async function main() {
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      calls.push({ target: `${req.method} ${req.url}`, body });
      const [status, answer] = reply(req.method ?? '', req.url ?? '', body);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(answer === null ? 'null' : JSON.stringify(answer));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'publishable-test-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-key';

  // Route handlers read cookies and refresh pages through Next, which is not running here.
  const session = `base64-${Buffer.from(JSON.stringify({
    access_token: 'test-token', refresh_token: 'test', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: {},
  })).toString('base64url')}`;
  /* eslint-disable @typescript-eslint/no-require-imports */
  require('next/headers').cookies = async () => ({
    getAll: () => (signedInAs ? [{ name: 'sb-127-auth-token', value: session }] : []),
    set: () => {},
  });
  require('next/cache').revalidatePath = () => {};
  /* eslint-enable @typescript-eslint/no-require-imports */

  const reports = await import('../app/api/admin/reports/route');
  const challenges = await import('../app/api/admin/challenges/[id]/route');
  const users = await import('../app/api/admin/users/[id]/route');
  const visit = await import('../app/api/visit/route');
  const open = await import('../app/api/practice/open/route');

  const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
    new NextRequest('http://localhost/api', { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const at = (id: string) => ({ params: Promise.resolve({ id }) });
  const called = (text: string) => calls.filter((call) => call.target.includes(text));

  // Every admin route: guests get 401, members get 403, and nothing is changed
  const attempts = [
    () => reports.GET(),
    () => reports.POST(request('POST', { challengeId: CHALLENGE, action: 'hide' })),
    () => challenges.PATCH(request('PATCH', { title: 'Changed title' }), at(CHALLENGE)),
    () => challenges.DELETE(request('DELETE'), at(CHALLENGE)),
    () => users.PATCH(request('PATCH', { action: 'ban', hideChallenges: true }), at(OTHER_ADMIN)),
    () => users.DELETE(request('DELETE'), at(ADMIN)),
  ];
  for (const [who, expected] of [[null, 401], [USER, 403]] as const) {
    signedInAs = who;
    calls.length = 0;
    for (const attempt of attempts) assert.equal((await attempt()).status, expected);
    assert.equal(called('/rpc/admin_').length + called('/auth/v1/admin/').length, 0, 'a refused request reaches no admin function');
  }

  // Admins cannot ban or delete themselves or another admin
  signedInAs = ADMIN;
  calls.length = 0;
  for (const id of [ADMIN, OTHER_ADMIN]) {
    assert.equal((await users.PATCH(request('PATCH', { action: 'ban', hideChallenges: false }), at(id))).status, 403);
    assert.equal((await users.DELETE(request('DELETE'), at(id))).status, 403);
  }
  assert.equal((await users.DELETE(request('DELETE'), at(CHALLENGE))).status, 404);
  assert.equal(called('/auth/v1/admin/').length, 0);

  // A ban blocks the account, ends its sessions, is logged, and hides challenges only when asked
  assert.equal((await users.PATCH(request('PATCH', { action: 'ban' }), at(USER))).status, 400, 'the choice about challenges is required');
  assert.equal((await users.PATCH(request('PATCH', { action: 'ban', hideChallenges: false }), at(USER))).status, 200);
  assert.equal(called(`PUT /auth/v1/admin/users/${USER}`)[0].body.ban_duration, '876000h');
  assert.deepEqual(called('/rpc/end_user_sessions')[0].body, { p_user_id: USER });
  assert.equal(called('/admin_actions')[0].body.action, 'ban_user');
  assert.equal(called('/rpc/admin_hide_user_challenges').length, 0);
  assert.equal((await users.PATCH(request('PATCH', { action: 'ban', hideChallenges: true }), at(USER))).status, 200);
  assert.equal(called('/rpc/admin_hide_user_challenges').length, 1);
  assert.equal((await users.PATCH(request('PATCH', { action: 'unban' }), at(USER))).status, 200);
  assert.equal(called(`PUT /auth/v1/admin/users/${USER}`)[2].body.ban_duration, 'none');
  assert.equal((await users.DELETE(request('DELETE'), at(USER))).status, 200);
  assert.equal(called(`DELETE /auth/v1/admin/users/${USER}`).length, 1);

  // Editing sends only the changed columns; a private challenge answers like a missing one
  calls.length = 0;
  assert.equal((await challenges.PATCH(request('PATCH', { title: 'Changed title' }), at(CHALLENGE))).status, 200);
  assert.deepEqual(called('/rpc/admin_update_challenge')[0].body, { p_id: CHALLENGE, p_challenge: { title: 'Changed title' }, p_solution: {} });
  assert.equal((await challenges.PATCH(request('PATCH', { visibility: 'private' }), at(CHALLENGE))).status, 400);
  assert.equal((await challenges.PATCH(request('PATCH', { rawText: 'not a challenge' }), at(CHALLENGE))).status, 400);
  assert.equal((await challenges.PATCH(request('PATCH', { title: 'Changed title' }), at('not-an-id'))).status, 404);
  publicChallenge = false;
  assert.equal((await challenges.PATCH(request('PATCH', { title: 'Changed title' }), at(CHALLENGE))).status, 404);
  assert.equal((await challenges.DELETE(request('DELETE'), at(CHALLENGE))).status, 404);

  // Visits: bots and other sites are ignored, a guest's address is never sent on
  const browser = { 'user-agent': 'Mozilla/5.0 Firefox/140', 'x-forwarded-for': '203.0.113.9' };
  signedInAs = null;
  calls.length = 0;
  await visit.POST(request('POST', { landing: true }, { ...browser, 'user-agent': 'Googlebot/2.1' }));
  await visit.POST(request('POST', { landing: true }, { ...browser, 'sec-fetch-site': 'cross-site' }));
  assert.equal(called('/rpc/record_visit').length, 0);
  assert.equal((await visit.POST(request('POST', { landing: true }, browser))).status, 204);
  const guest = called('/rpc/record_visit')[0].body;
  assert.equal(guest.p_user_id, null);
  assert.equal(guest.p_landing, true);
  assert.ok(!JSON.stringify(guest).includes('203.0.113.9'));
  signedInAs = USER;
  await visit.POST(request('POST', {}, browser));
  assert.deepEqual(called('/rpc/record_visit')[1].body, { p_user_id: USER, p_guest_key: null, p_landing: false });

  const day = new Date('2026-12-24T10:00:00Z');
  assert.equal(guestKey('1.1.1.1', 'a', 's', day), guestKey('1.1.1.1', 'a', 's', new Date('2026-12-24T23:00:00Z')));
  assert.notEqual(guestKey('1.1.1.1', 'a', 's', day), guestKey('1.1.1.1', 'a', 's', new Date('2026-12-25T00:00:00Z')));
  assert.ok(isBot('') && isBot('HeadlessChrome') && !isBot(browser['user-agent']));

  // Opening a challenge: only ones the user can see, and only real built-ins
  calls.length = 0;
  assert.equal((await open.POST(request('POST', { challengeId: CHALLENGE }))).status, 404);
  assert.equal((await open.POST(request('POST', { builtinId: 'made-up' }))).status, 404);
  assert.equal(called('/rpc/record_practice_event').length, 0);
  assert.equal((await open.POST(request('POST', { builtinId: SAMPLE_CHALLENGES[0].id, language: 'wrong' }))).status, 200);
  assert.deepEqual(called('/rpc/record_practice_event')[0].body, {
    p_user_id: USER, p_challenge_id: null, p_builtin_id: SAMPLE_CHALLENGES[0].id, p_language: SAMPLE_CHALLENGES[0].language, p_event: 'open',
  });

  // The edit form's text gives back exactly the same challenge
  const contentDir = path.join(root, 'content/challenges');
  const texts = [
    ...SAMPLE_CHALLENGES.map((sample) => sample.raw),
    ...fs.readdirSync(contentDir).filter((file) => file.endsWith('.txt')).map((file) => fs.readFileSync(path.join(contentDir, file), 'utf8')),
  ];
  const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
  for (const text of texts) {
    const before = parseChallenge(text);
    const { reference, ...solver } = before;
    const after = parseChallenge(challengeToRawText(solver, reference));
    assert.ok(isDeepStrictEqual(plain(after), plain(before)), `text survives editing: ${before.metadata.title}`);
  }

  // Every admin function checks the role, and every admin page reads through the checked helper
  const sql = read('supabase/migrations/202612240001_admin_dashboard.sql');
  const functions = [...sql.matchAll(/create or replace function public\.(admin_\w+)[\s\S]*?\$\$([\s\S]*?)\$\$/g)];
  assert.ok(functions.length >= 12);
  for (const [, name, body] of functions) assert.ok(body.includes('perform public.require_site_admin();'), `${name} checks the role`);
  const pages = fs.readdirSync(path.join(root, 'src/app/admin'), { recursive: true }).map(String).filter((file) => file.endsWith('page.tsx'));
  assert.ok(pages.length >= 8);
  for (const page of pages) assert.match(read(path.join('src/app/admin', page)), /await (adminRead|requireAdminPage)/, `${page} checks the role itself`);

  server.closeAllConnections();
  server.close();
  console.log('Admin dashboard tests passed.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
