import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { USER_AI_KEY_HEADER } from '../lib/ai-key';
import { safeReturnPath, withQueryParam } from '../lib/utils';
import { generateChallengeAuthorPrompt } from '../lib/prompts/master-prompt';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function geminiResponse(text: string) {
  return Response.json({
    candidates: [{ content: { parts: [{ text }] } }],
  });
}

async function main() {
  // 1. Safe return path helper
  assert.equal(safeReturnPath('/challenges/create?method=ai', '/settings/account'), '/challenges/create?method=ai');
  assert.equal(safeReturnPath('https://evil.example/x', '/settings/account'), null);
  assert.equal(safeReturnPath('//evil.example/x', '/settings/account'), null);
  assert.equal(safeReturnPath('/\\evil.example', '/settings/account'), null);
  assert.equal(safeReturnPath('/settings/account?next=/foo', '/settings/account'), null);
  assert.equal(safeReturnPath('/settings/account', '/settings/account'), null);
  assert.equal(safeReturnPath('/challenges/create\nheader', '/settings/account'), null);
  assert.equal(
    withQueryParam('/challenges/create?method=ai#get-prompt', 'keySaved', '1'),
    '/challenges/create?method=ai&keySaved=1#get-prompt'
  );

  // 2. JavaScript file extension in prompt
  const jsPrompt = generateChallengeAuthorPrompt({ mode: 'suggest', language: 'JavaScript', level: 2, domain: 'Auth, JWT & Sessions', challengeType: 'Fix Bug' });
  assert.ok(jsPrompt.includes('editableFiles: src/solution.js'), 'JavaScript author prompt must use .js');

  // 3. Route tests (no Supabase in local test environment)
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.AI_MODEL;
  process.env.AI_API_KEY = 'site-server-key-should-never-be-used';

  const { POST, stripOuterCodeFence } = await import('../app/api/challenges/generate/route');

  const validRaw = SAMPLE_CHALLENGES[0].raw;
  assert.equal(stripOuterCodeFence(`\`\`\`text\n${validRaw}\n\`\`\``), validRaw.trim());
  assert.equal(stripOuterCodeFence(validRaw), validRaw.trim());

  const userKey = 'AIzaSyTestUserKey_1234567890abcdefgh';
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  try {
    // Missing user key -> 400 and never calls Google or uses site key
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('fetch must not be called without user key');
    }) as typeof fetch;

    const noKeyRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    const noKeyBody = await noKeyRes.json();
    assert.equal(noKeyRes.status, 400);
    assert.equal(noKeyBody.code, 'missing_key');
    assert.equal(fetchCalls, 0);

    // Invalid key format -> 400
    const badKeyRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: 'short' },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    const badKeyBody = await badKeyRes.json();
    assert.equal(badKeyRes.status, 400);
    assert.equal(badKeyBody.code, 'invalid_key');

    // Idea mode requires an idea description
    const shortIdeaRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'idea',
          language: 'Go',
          level: 4,
          idea: 'too',
        }),
      })
    );
    assert.equal(shortIdeaRes.status, 400);

    // Valid suggest mode returns validated rawText and sends ONLY user's key
    let seenKey = '';
    globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      fetchCalls += 1;
      const headers = new Headers(init?.headers);
      seenKey = headers.get('x-goog-api-key') ?? '';
      return geminiResponse(`\`\`\`\n${validRaw}\n\`\`\``);
    }) as typeof fetch;

    const okRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(seenKey, userKey);
    assert.ok(okBody.rawText.includes('---METADATA---'));
    assert.ok(okBody.metadata.fileCount >= 1);

    // Valid idea mode sends the user's idea to Gemini
    let seenPrompt = '';
    globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body ?? '{}'));
      seenPrompt = payload.contents?.[0]?.parts?.[0]?.text ?? '';
      return geminiResponse(validRaw);
    }) as typeof fetch;

    const ideaRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'idea',
          language: 'Go',
          level: 3,
          idea: 'Retry webhook handler safely using idempotency keys',
        }),
      })
    );
    assert.equal(ideaRes.status, 200);
    assert.ok(seenPrompt.includes('Retry webhook handler safely using idempotency keys'));

    // Auto-repair pass when first reply misses ---REFERENCE---
    let attempt = 0;
    globalThis.fetch = (async () => {
      attempt += 1;
      if (attempt === 1) return geminiResponse('---METADATA---\ntrack: 1\n---TASK---\nIncomplete');
      return geminiResponse(validRaw);
    }) as typeof fetch;

    const repairRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    assert.equal(repairRes.status, 200);
    assert.equal(attempt, 2, 'must retry once to repair missing tags');

    // Still invalid after repair -> 502 with rawText + validationErrors
    globalThis.fetch = (async () => geminiResponse('not a tagged challenge')) as typeof fetch;
    const stillInvalidRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    const stillInvalidBody = await stillInvalidRes.json();
    assert.equal(stillInvalidRes.status, 502);
    assert.ok(Array.isArray(stillInvalidBody.validationErrors) && stillInvalidBody.validationErrors.length > 0);
    assert.equal(stillInvalidBody.rawText, 'not a tagged challenge');

    // Rejected user key -> 400 and never leaks key
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { message: `API_KEY_INVALID ${userKey}` } }), { status: 400 })) as typeof fetch;
    const rejectedRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    const rejectedBody = await rejectedRes.json();
    assert.equal(rejectedRes.status, 400);
    assert.equal(rejectedBody.code, 'invalid_key');
    assert.ok(!String(rejectedBody.error).includes(userKey), 'error must never leak user key');

    // Rate limit from Google -> 429
    globalThis.fetch = (async () => new Response('{"error":{"code":429}}', { status: 429 })) as typeof fetch;
    const rateRes = await POST(
      new NextRequest('http://localhost/api/challenges/generate', {
        method: 'POST',
        headers: { [USER_AI_KEY_HEADER]: userKey },
        body: JSON.stringify({
          mode: 'suggest',
          language: 'TypeScript',
          level: 2,
          domain: 'Auth, JWT & Sessions',
          challengeType: 'Fix Bug',
        }),
      })
    );
    assert.equal(rateRes.status, 429);
    assert.equal((await rateRes.json()).code, undefined, 'a Google limit is not a bad key');

    // The whole build has one time limit -> 504, and no further models are tried
    const originalTimeout = AbortSignal.timeout;
    let slowCalls = 0;
    try {
      const deadline = new AbortController();
      AbortSignal.timeout = (ms: number) => (ms === 90_000 ? deadline.signal : originalTimeout.call(AbortSignal, ms));
      globalThis.fetch = (async () => {
        slowCalls += 1;
        deadline.abort();
        throw new Error('timed out');
      }) as typeof fetch;
      const slowRes = await POST(
        new NextRequest('http://localhost/api/challenges/generate', {
          method: 'POST',
          headers: { [USER_AI_KEY_HEADER]: userKey },
          body: JSON.stringify({ mode: 'idea', language: 'Go', level: 3, idea: 'Retry webhook handler safely' }),
        })
      );
      assert.equal(slowRes.status, 504);
      assert.equal(slowCalls, 1);
    } finally {
      AbortSignal.timeout = originalTimeout;
    }
  } finally {
    globalThis.fetch = originalFetch;
  }

  // 4. Static checks: strict BYOK, no banned icons, no em dashes, required links present
  const routeSrc = read('src/app/api/challenges/generate/route.ts');
  const routeCodeOnly = routeSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!routeCodeOnly.includes('process.env.AI_API_KEY'), 'generate route must never read site AI_API_KEY');

  const filesToCheck = [
    'src/app/challenges/create/ChallengeCreatorPage.tsx',
    'src/components/common/PromptCopiedDialog.tsx',
    'src/app/settings/account/AiKeySection.tsx',
    'src/app/api/challenges/generate/route.ts',
  ];
  for (const file of filesToCheck) {
    const src = read(file);
    assert.ok(!/\b(Sparkles|Zap|Wand2)\b/.test(src), `${file} uses a banned icon`);
    assert.ok(!src.includes('—'), `${file} contains an em dash`);
  }

  const creatorSrc = read('src/app/challenges/create/ChallengeCreatorPage.tsx');
  assert.ok(creatorSrc.includes('href="/mcp"'), 'create page must link to /mcp');
  assert.ok(creatorSrc.includes('/settings/account?next='), 'create page must link to account key setup with return path');
  assert.ok(creatorSrc.includes('PromptCopiedDialog'), 'create page must open PromptCopiedDialog after copying');

  const dialogSrc = read('src/components/common/PromptCopiedDialog.tsx');
  assert.ok(dialogSrc.includes('https://chatgpt.com/'), 'popup must link to ChatGPT');
  assert.ok(dialogSrc.includes('https://gemini.google.com/app'), 'popup must link to Gemini');
  assert.ok(dialogSrc.includes('https://claude.ai/new'), 'popup must link to Claude');

  console.log('challenge-generate: PASS');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
