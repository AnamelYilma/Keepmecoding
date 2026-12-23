import { createMcpHandler } from 'mcp-handler';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { prepareChallenge } from '@/lib/challenges/prepare';
import { isAgentKeyFormat } from '@/lib/agent-keys';
import { getSiteUrl } from '@/lib/env';
import { CHALLENGE_TYPES, SUPPORTED_LANGUAGES, TRACK_DEFINITIONS, generateMasterPrompt } from '@/lib/prompts/master-prompt';

// Remote MCP server: an AI agent holding a user's personal key creates private challenges for that user.
// Key checks and writes run in SECURITY DEFINER functions (see 202612060001_agent_api_keys.sql),
// so this route only uses the publishable key and never the service-role key.

// 300,000-character challenge_text, worst case 4 bytes per character plus JSON escaping.
const MAX_BODY_BYTES = 1_500_000;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Challenge storage is not configured.');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function text(value: string, isError = false) {
  return { content: [{ type: 'text' as const, text: value }], isError };
}

function agentKeyFrom(ctx: { http?: { authInfo?: { token?: string } } }): string {
  const key = ctx.http?.authInfo?.token;
  if (typeof key !== 'string') throw new Error('Missing agent key.');
  return key;
}

const AGENT_INSTRUCTIONS = `
AGENT MODE (Keep Me Coding MCP):
- You are connected to the developer's Keep Me Coding account. Talk with the developer in this chat as described above.
- When the challenge is ready, call the create_challenge tool with the full tagged text (starting at ---METADATA---) as challenge_text. Do not paste the challenge into the chat.
- If create_challenge returns validation errors, fix exactly those problems and call it again.
- Call list_my_challenges first to avoid repeating topics the developer already has.`;

const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      'get_challenge_format',
      {
        title: 'Get challenge format',
        description:
          'Returns the Keep Me Coding authoring instructions and exact tagged format for a challenge at the given track, level, type and language. Call this before create_challenge.',
        inputSchema: z.object({
          track: z.number().int().min(1).max(10).describe(
            Object.entries(TRACK_DEFINITIONS).map(([n, t]) => `${n}: ${t.title}`).join('; ')
          ),
          level: z.number().int().min(1).max(12).describe('1 = foundational, 12 = deep production resilience'),
          type: z.string().trim().min(2).max(40).describe(`One of ${CHALLENGE_TYPES.join(', ')}, or any custom type`),
          // HTML/CSS is two languages; the validator allows exactly one editable language.
          language: z.enum(SUPPORTED_LANGUAGES.filter((lang) => lang !== 'HTML/CSS') as [string, ...string[]]),
        }),
        annotations: { readOnlyHint: true },
      },
      async ({ track, level, type, language }) =>
        text(generateMasterPrompt({ track, level, type, language }) + AGENT_INSTRUCTIONS)
    );

    server.registerTool(
      'create_challenge',
      {
        title: 'Create challenge',
        description:
          'Validates a Keep Me Coding tagged challenge and saves it as a private challenge in the developer\'s account. Returns a link to open it, or validation errors to fix and retry.',
        inputSchema: z.object({
          challenge_text: z.string().min(1).max(300_000).describe('Full tagged challenge text starting at ---METADATA---'),
          title: z.string().max(120).optional(),
          summary: z.string().max(500).optional(),
          topic: z.string().max(80).optional(),
          learning_goal: z.string().max(500).optional(),
          explanation: z.string().max(8000).optional().describe('Shown to the developer only after they pass'),
          sources: z.array(z.object({ label: z.string().max(120), url: z.string().url() })).max(8).optional(),
        }),
      },
      async (args, ctx) => {
        // Agent-created challenges are always private; the developer decides whether to publish.
        const prepared = prepareChallenge({
          rawText: args.challenge_text,
          title: args.title,
          summary: args.summary,
          topic: args.topic,
          learningGoal: args.learning_goal,
          explanation: args.explanation,
          sources: args.sources ?? [],
          visibility: 'private',
        });
        if (!prepared.ok) {
          const details = prepared.validationErrors?.length ? `\n- ${prepared.validationErrors.join('\n- ')}` : '';
          return text(`${prepared.error}${details}`, true);
        }

        const c = prepared.challenge;
        let siteUrl: string;
        try {
          siteUrl = getSiteUrl();
        } catch (configErr) {
          console.error('[API /api/mcp] Missing NEXT_PUBLIC_SITE_URL:', configErr);
          return text('Challenge saving is temporarily unavailable (site URL not configured). Please try again later.', true);
        }

        const { data: id, error } = await getSupabase().rpc('agent_create_challenge', {
          p_key: agentKeyFrom(ctx),
          p_title: c.title,
          p_summary: c.summary,
          p_topic: c.topic,
          p_language: c.language,
          p_track: c.track,
          p_level: c.level,
          p_challenge_type: c.challengeType,
          p_challenge: c.solverChallenge,
          p_reason: c.reason,
          p_learning_goal: c.learningGoal,
          p_reference_solution: c.reference,
          p_author_explanation: c.explanation,
          p_source_urls: c.sources,
        });

        if (error || typeof id !== 'string') {
          if (error?.message?.includes('Hourly challenge limit reached')) {
            return text('Hourly limit reached: 20 new challenges per hour across your account. Try again later.', true);
          }
          console.error('[API /api/mcp] agent_create_challenge failed:', error?.code ?? 'unknown');
          return text('Could not save the challenge. Please retry.', true);
        }

        return text(`Saved as a private challenge "${c.title}". Open it: ${siteUrl}/challenges/${id}`);
      }
    );

    server.registerTool(
      'list_my_challenges',
      {
        title: 'List my challenges',
        description: 'Lists the developer\'s own challenges (titles and metadata only), newest first.',
        inputSchema: z.object({ limit: z.number().int().min(1).max(50).optional() }),
        annotations: { readOnlyHint: true },
      },
      async ({ limit }, ctx) => {
        const { data, error } = await getSupabase().rpc('agent_list_challenges', {
          p_key: agentKeyFrom(ctx),
          p_limit: limit ?? 20,
        });
        if (error) {
          console.error('[API /api/mcp] agent_list_challenges failed:', error.code ?? 'unknown');
          return text('Could not load challenges. Please retry.', true);
        }
        return text(JSON.stringify(data ?? []));
      }
    );
  },
  { serverInfo: { name: 'keepcoding', version: '1.0.0' } }
);

function unauthorized(message: string) {
  // Plain bearer challenge with no resource_metadata: advertising OAuth discovery makes
  // Claude Code and Cursor ignore the configured Authorization header.
  return Response.json(
    { error: message },
    { status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="keepcoding"' } }
  );
}

function tooLarge() {
  return Response.json({ error: 'Request body too large.' }, { status: 413 });
}

/** Reads at most MAX_BODY_BYTES, whatever content-length claims (it can be missing or wrong). */
async function readLimitedBody(req: Request): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function handler(req: Request): Promise<Response> {
  const contentLength = Number(req.headers.get('content-length') ?? 0);
  if (!Number.isFinite(contentLength) || contentLength > MAX_BODY_BYTES) return tooLarge();

  const authParts = req.headers.get('authorization')?.trim().split(/\s+/) ?? [];
  const [scheme, token] = authParts.length === 2 ? authParts : [];
  if (scheme?.toLowerCase() !== 'bearer' || !token || !isAgentKeyFormat(token)) {
    return unauthorized('Missing or malformed Keep Me Coding agent key.');
  }

  let userId: unknown;
  try {
    const { data, error } = await getSupabase().rpc('agent_key_owner', { p_key: token });
    if (error) {
      console.error('[API /api/mcp] agent_key_owner failed:', error.code ?? 'unknown');
      return Response.json({ error: 'Could not verify the agent key.' }, { status: 503 });
    }
    userId = data;
  } catch (err) {
    console.error('[API /api/mcp] Supabase client init failed:', err instanceof Error ? err.message : 'unknown');
    return Response.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
  }
  if (typeof userId !== 'string') return unauthorized('Invalid or revoked Keep Me Coding agent key.');

  let forwarded = req;
  if (req.method === 'POST') {
    const body = await readLimitedBody(req);
    if (!body) return tooLarge();
    forwarded = new Request(req.url, { method: req.method, headers: req.headers, body: body as BodyInit });
  }

  // mcp-handler passes req.auth to tools as ctx.http.authInfo; the key stays server-side.
  (forwarded as Request & { auth?: unknown }).auth = { token, clientId: userId, scopes: [] };
  return mcpHandler(forwarded);
}

export { handler as GET, handler as POST, handler as DELETE };
