import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkRateLimit } from '../lib/rate-limit';
import { parseJudgeResponse } from '../lib/judge/judge-parser';
import { humanizeClientError, isSensitiveMessage } from '../lib/errors';

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function run() {
  console.log('--- Pre-Production Audit Regression Tests ---');

  // 1. Sliding window rate limiter
  const key = `test-rl-${Date.now()}`;
  const t0 = 1_700_000_000_000;
  assert.equal(checkRateLimit(key, 2, 10_000, t0).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000, t0 + 100).allowed, true);
  const blocked = checkRateLimit(key, 2, 10_000, t0 + 200);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  assert.equal(checkRateLimit(key, 2, 10_000, t0 + 10_500).allowed, true);

  // 2. Strict judge verdict parsing (must NOT accept "NOT PASS" as PASS)
  const notPass = parseJudgeResponse('---VERDICT---\nNOT PASS\n---SUMMARY---\nMissing guard');
  assert.equal(notPass.verdict, 'FAIL', '"NOT PASS" must parse as FAIL');
  const doesNotPass = parseJudgeResponse('---VERDICT---\nDOES NOT PASS\n---SUMMARY---\nBroken');
  assert.equal(doesNotPass.verdict, 'FAIL', '"DOES NOT PASS" must parse as FAIL');
  const realPass = parseJudgeResponse('---VERDICT---\nPASS\n---SUMMARY---\nAll tests pass');
  assert.equal(realPass.verdict, 'PASS', '"PASS" must parse as PASS');
  const markdownPartial = parseJudgeResponse('---VERDICT---\n**PARTIAL**\n---SUMMARY---\nClose');
  assert.equal(markdownPartial.verdict, 'PARTIAL', 'Markdown-wrapped PARTIAL must parse as PARTIAL');

  // 3. Error sanitization: blocks DB/JS internals without hiding friendly auth copy
  assert.equal(
    humanizeClientError(new Error('invalid input syntax for type uuid: "abc"'), 'Friendly'),
    'Friendly'
  );
  assert.equal(
    humanizeClientError(new Error('duplicate key value violates unique constraint "x"'), 'Friendly'),
    'Friendly'
  );
  assert.equal(
    humanizeClientError(new Error("Cannot read properties of undefined (reading 'foo')"), 'Friendly'),
    'Friendly'
  );
  assert.equal(
    humanizeClientError(new Error('infinite recursion detected in policy for relation "challenges"'), 'Friendly'),
    'Friendly'
  );
  assert.equal(isSensitiveMessage('password=supersecret'), true);
  assert.equal(isSensitiveMessage('Bearer abc123'), true);
  assert.equal(isSensitiveMessage('Use at least 8 characters for your password.'), false);
  assert.equal(isSensitiveMessage('Invalid apiKey in request'), true);

  // 4. Critical RLS lockdown migration present and drops both vulnerable policies
  const migration = read('supabase/migrations/202612230001_lock_invites_and_access.sql');
  assert.match(migration, /drop policy if exists "Anyone can validate active invite tokens"/i);
  assert.match(migration, /revoke select on public\.challenge_invites from anon/i);
  assert.match(migration, /drop policy if exists "Users can enroll themselves into challenge access"/i);
  assert.match(migration, /revoke insert on public\.challenge_access from authenticated/i);
  assert.match(migration, /create or replace function public\.preview_challenge_invite/i);

  // 5. Sandboxed local runner uses opaque iframe (no same-origin Worker) with connect-src 'none'
  const runner = read('src/lib/runner/local-runner.ts');
  assert.match(runner, /sandbox', 'allow-scripts'/);
  assert.doesNotMatch(runner, /allow-same-origin/);
  assert.match(runner, /connect-src 'none'/);
  assert.doesNotMatch(runner, /new Worker\(url\)/);

  // 6. Proxy protects /history and guards against transient auth lookup outage
  const proxy = read('src/lib/supabase/proxy.ts');
  assert.match(proxy, /pathname\.startsWith\('\/history'\)/);
  assert.match(proxy, /authLookupFailed/);

  // 7. MCP resolves site URL before saving challenge and logs errors
  const mcp = read('src/app/api/mcp/route.ts');
  const siteUrlIdx = mcp.indexOf('siteUrl = getSiteUrl()');
  const rpcIdx = mcp.indexOf("rpc('agent_create_challenge'");
  assert.ok(siteUrlIdx > -1 && rpcIdx > -1 && siteUrlIdx < rpcIdx, 'MCP must validate siteUrl before RPC insert');

  // 8. ESLint ignores generated public/ts-lib
  const eslintCfg = read('eslint.config.mjs');
  assert.match(eslintCfg, /public\/ts-lib/);

  // 9. EditorErrorBoundary wraps CodeMirror
  const editor = read('src/components/workspace/CodeEditor.tsx');
  assert.match(editor, /<EditorErrorBoundary/);

  // 10. Transpile route requires auth and counts expressions in size cap
  const transpile = read('src/app/api/transpile/route.ts');
  assert.match(transpile, /supabase\.auth\.getUser\(\)/);
  assert.match(transpile, /expressionsChars/);

  console.log('--- Pre-Production Audit Regression Tests: All checks passed! ---');
}

run();
