// Keep Me Coding - Agent Keys & MCP Route Test Suite
// Runs the real /api/mcp handler against a local stand-in for Supabase's RPC endpoint.
import http from 'http';
import type { AddressInfo } from 'net';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { generateAgentKey, hashAgentKey, isAgentKeyFormat } from '../lib/agent-keys';
import { prepareChallenge } from '../lib/challenges/prepare';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const USER_ID = '11111111-1111-4111-8111-111111111111';
const CHALLENGE_ID = '22222222-2222-4222-8222-222222222222';
const activeKeys = new Map<string, string>();
const rpcCalls: { fn: string; body: Record<string, unknown> }[] = [];

function startFakeSupabase(): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const fn = req.url?.match(/\/rest\/v1\/rpc\/([a-z_]+)/)?.[1] ?? '';
      const body = raw ? JSON.parse(raw) : {};
      rpcCalls.push({ fn, body });
      const owner = typeof body.p_key === 'string' ? activeKeys.get(hashAgentKey(body.p_key)) ?? null : null;
      res.setHeader('Content-Type', 'application/json');
      if (fn === 'agent_key_owner') return res.end(JSON.stringify(owner));
      if (!owner) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ code: '28000', message: 'Invalid agent key' }));
      }
      if (fn === 'agent_create_challenge') return res.end(JSON.stringify(CHALLENGE_ID));
      if (fn === 'agent_list_challenges') return res.end(JSON.stringify([{ id: CHALLENGE_ID, title: 'Saved one' }]));
      res.statusCode = 404;
      res.end('{}');
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function callMcp(handler: (req: Request) => Promise<Response>, key: string | null, method: string, params: object = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': '2025-06-18',
  };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await handler(new Request('http://localhost:3002/api/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }));
  const bodyText = await res.text();
  // Streamable HTTP may answer as SSE: take the JSON from the data line.
  const json = bodyText.includes('data:')
    ? JSON.parse(bodyText.split('\n').find((line) => line.startsWith('data:'))!.slice(5))
    : bodyText ? JSON.parse(bodyText) : null;
  return { res, json };
}

async function runTestSuite() {
  console.log('=== Step 1: Agent key format and hashing ===');
  const { key, prefix, hash } = generateAgentKey();
  assert(isAgentKeyFormat(key), 'Generated key must match the kmc_ format');
  assert(key.startsWith(prefix) && prefix.length === 12, 'Prefix must be the first 12 characters');
  assert(/^[0-9a-f]{64}$/.test(hash) && hash === hashAgentKey(key), 'Hash must be stable SHA-256 hex');
  assert(generateAgentKey().key !== key, 'Keys must be unique');
  assert(!isAgentKeyFormat('kmc_short') && !isAgentKeyFormat(`sk_${key.slice(4)}`), 'Malformed keys must be rejected');
  console.log('[PASS] Keys are random, prefixed and stored only as SHA-256.');

  console.log('\n=== Step 2: Shared challenge preparation ===');
  const sample = SAMPLE_CHALLENGES[0].raw;
  const prepared = prepareChallenge({ rawText: sample, visibility: 'private', sources: [] });
  assert(prepared.ok, `Sample challenge must prepare: ${!prepared.ok && prepared.error}`);
  assert(!('reference' in prepared.challenge.solverChallenge), 'Solver copy must not contain the reference solution');
  const broken = prepareChallenge({ rawText: 'not a challenge', visibility: 'private', sources: [] });
  assert(!broken.ok && broken.status === 400, 'Invalid challenge text must be rejected');
  const noVisibility = prepareChallenge({ rawText: sample, sources: [] });
  assert(!noVisibility.ok, 'Missing visibility must be rejected (web route behavior unchanged)');
  console.log('[PASS] Web and MCP share one validation path.');

  console.log('\n=== Step 3: MCP route auth and tools ===');
  const fake = await startFakeSupabase();
  const { port } = fake.address() as AddressInfo;
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${port}`;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://keepcoding.test';
  const { POST } = await import('../app/api/mcp/route');

  try {
    const noKey = await callMcp(POST, null, 'tools/list');
    assert(noKey.res.status === 401, 'Missing key must return 401');
    const challenge = noKey.res.headers.get('www-authenticate') ?? '';
    assert(challenge.startsWith('Bearer') && !challenge.includes('resource_metadata'), '401 must not advertise OAuth discovery');

    assert((await callMcp(POST, 'kmc_bad', 'tools/list')).res.status === 401, 'Malformed key must return 401');
    assert((await callMcp(POST, key, 'tools/list')).res.status === 401, 'Unknown key must return 401');

    activeKeys.set(hash, USER_ID);
    const init = await callMcp(POST, key, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
    });
    assert(init.res.status === 200 && init.json?.result?.serverInfo?.name === 'keepcoding', `Initialize must succeed: ${JSON.stringify(init.json)}`);

    const list = await callMcp(POST, key, 'tools/list');
    const toolNames = (list.json?.result?.tools ?? []).map((tool: { name: string }) => tool.name).sort();
    assert(JSON.stringify(toolNames) === JSON.stringify(['create_challenge', 'get_challenge_format', 'list_my_challenges']), `Unexpected tools: ${toolNames}`);

    const format = await callMcp(POST, key, 'tools/call', {
      name: 'get_challenge_format',
      arguments: { track: 8, level: 6, type: 'Fix Bug', language: 'Go' },
    });
    const formatText: string = format.json?.result?.content?.[0]?.text ?? '';
    assert(formatText.includes('---METADATA---') && formatText.includes('create_challenge'), 'Format tool must return the tagged format and agent instructions');

    const php = await callMcp(POST, key, 'tools/call', {
      name: 'get_challenge_format',
      arguments: { track: 5, level: 3, type: 'Fix Bug', language: 'PHP' },
    });
    assert(!php.json?.error && !php.json?.result?.isError, 'PHP must be accepted by get_challenge_format');

    const htmlCss = await callMcp(POST, key, 'tools/call', {
      name: 'get_challenge_format',
      arguments: { track: 2, level: 3, type: 'Fix Bug', language: 'HTML/CSS' },
    });
    assert(htmlCss.json?.error || htmlCss.json?.result?.isError, 'HTML/CSS must be refused: it fails single-language validation');

    rpcCalls.length = 0;
    const created = await callMcp(POST, key, 'tools/call', {
      name: 'create_challenge',
      arguments: { challenge_text: sample },
    });
    const createdText: string = created.json?.result?.content?.[0]?.text ?? '';
    assert(!created.json?.result?.isError && createdText.includes(`https://keepcoding.test/challenges/${CHALLENGE_ID}`), `Create must return the challenge link: ${createdText}`);
    const createCall = rpcCalls.find((call) => call.fn === 'agent_create_challenge');
    assert(createCall?.body.p_key === key, 'Create must identify the owner by key');
    assert(!createdText.includes(key), 'The key must never appear in tool output');
    assert(!('reference' in (createCall.body.p_challenge as object)), 'Solver copy must not include the reference');

    const invalid = await callMcp(POST, key, 'tools/call', {
      name: 'create_challenge',
      arguments: { challenge_text: '---METADATA---\ntrack: 1' },
    });
    assert(invalid.json?.result?.isError === true && /format needs correction/.test(invalid.json.result.content[0].text), 'Invalid text must return fix errors');

    const mine = await callMcp(POST, key, 'tools/call', { name: 'list_my_challenges', arguments: {} });
    assert((mine.json?.result?.content?.[0]?.text ?? '').includes('Saved one'), 'List must return the owner challenges');

    const oversized = new ReadableStream({
      start(controller) {
        const chunk = new Uint8Array(500_000).fill(32);
        for (let i = 0; i < 4; i++) controller.enqueue(chunk);
        controller.close();
      },
    });
    const big = await POST(new Request('http://localhost:3002/api/mcp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: oversized,
      duplex: 'half',
    } as RequestInit));
    assert(big.status === 413, `Oversized body without content-length must return 413, got ${big.status}`);

    activeKeys.delete(hash);
    assert((await callMcp(POST, key, 'tools/list')).res.status === 401, 'Revoked key must return 401 on the next call');
    console.log('[PASS] MCP route rejects bad keys, serves tools, and saves through key-scoped RPC.');
  } finally {
    fake.close();
  }

  console.log('\nAll agent MCP checks passed.');
}

runTestSuite().catch((error) => {
  console.error('[FAIL]', error instanceof Error ? error.message : error);
  process.exit(1);
});
