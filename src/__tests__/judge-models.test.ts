// Regression: Submit must reach a live Gemini model, not only models Google has retired
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { validateRawChallenge } from '../lib/parser/challenge-validator';

// Google answers 404 for these models (checked 2026-12-21)
const RETIRED = new Set(['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash']);

async function main() {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.AI_MODEL;
  process.env.AI_API_KEY = 'test-key-not-real';

  const triedModels: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const model = String(input).match(/models\/([^:]+):generateContent/)?.[1] ?? '';
    triedModels.push(model);
    if (RETIRED.has(model)) return new Response('{"error":{"code":404}}', { status: 404 });
    const verdict = JSON.stringify({ verdict: 'PASS', score: 100, summary: 'ok', lineFeedback: [] });
    return Response.json({ candidates: [{ content: { parts: [{ text: verdict }] } }] });
  }) as typeof fetch;

  const challenge = validateRawChallenge(SAMPLE_CHALLENGES[0].raw).challenge;
  assert.ok(challenge, 'sample challenge parses');

  const { POST } = await import('../app/api/judge/route');
  const res = await POST(
    new NextRequest('http://localhost/api/judge', {
      method: 'POST',
      body: JSON.stringify({ challenge, userFiles: challenge.files, mode: 'evaluate' }),
    })
  );
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.ok(triedModels.some((m) => !RETIRED.has(m)), `judge only tried retired models: ${triedModels.join(', ')}`);
  assert.ok(!String(body.model ?? '').includes('deterministic-engine'), `judge fell back to local engine: ${body.model}`);
  console.log('judge-models: PASS');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
