// Keep Me Coding - On-site AI Challenge Generation Route
// Uses ONLY the user's own Google AI Studio (Gemini) key from x-user-ai-key.
// Never uses the site's AI_API_KEY, and never stores or logs the user's key.

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { USER_AI_KEY_HEADER, isAiKeyFormat, isRejectedKey } from '@/lib/ai-key';
import { checkRateLimit, clientIpFromRequest } from '@/lib/rate-limit';
import { apiErrorPayload } from '@/lib/errors';
import { generateChallengeAuthorPrompt, normalizeChallengeType } from '@/lib/prompts/master-prompt';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';

const ALLOWED_LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust'] as const;

// One limit for the whole build, across every model and the repair pass.
const BUILD_TIMEOUT_MS = 90_000;

const generateSchema = z
  .object({
    mode: z.enum(['suggest', 'idea']),
    language: z.enum(ALLOWED_LANGUAGES),
    level: z.number().int().min(1).max(12),
    domain: z.string().trim().max(80).optional(),
    challengeType: z.string().trim().max(80).optional(),
    idea: z.string().trim().max(1500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'idea' && (!data.idea || data.idea.trim().length < 8)) {
      ctx.addIssue({
        code: 'custom',
        path: ['idea'],
        message: 'Describe the bug, feature, or topic you want to practice (at least 8 characters).',
      });
    }
    if (data.mode === 'suggest') {
      if (!data.domain || !normalizeChallengeType(data.domain, '')) {
        ctx.addIssue({
          code: 'custom',
          path: ['domain'],
          message: 'Choose or type a topic.',
        });
      }
      if (!data.challengeType || !normalizeChallengeType(data.challengeType, '')) {
        ctx.addIssue({
          code: 'custom',
          path: ['challengeType'],
          message: 'Choose or type a kind of work.',
        });
      }
    }
  });

// Strip a single outer markdown code fence if Gemini wrapped the entire tagged output.
export function stripOuterCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/.exec(trimmed);
  if (match && match[1].includes('---METADATA---')) {
    return match[1].trim();
  }
  return trimmed;
}

type GeminiCallResult =
  | { ok: true; text: string; model: string }
  | { ok: false; status: number; error: string };

async function callGemini(apiKey: string, prompt: string, signal: AbortSignal): Promise<GeminiCallResult> {
  const preferredModel = process.env.AI_MODEL?.trim() || 'gemini-flash-lite-latest';
  const modelsToTry = Array.from(new Set([preferredModel, 'gemini-flash-lite-latest', 'gemini-flash-latest']));
  let rateLimited = false;

  for (const model of modelsToTry) {
    if (signal.aborted) {
      return { ok: false, status: 499, error: 'Challenge generation was cancelled.' };
    }
    const targetUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4 },
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
        if (text.length > 0) {
          return { ok: true, text, model };
        }
        continue;
      }

      if (res.status === 429) rateLimited = true;
      const errText = await res.text();
      if (isRejectedKey(res.status, errText)) {
        return {
          ok: false,
          status: 400,
          error: 'Google did not accept your Gemini key. Check or replace it in Account settings.',
        };
      }
      console.warn(`[API /api/challenges/generate] Model ${model} returned status ${res.status}.`);
    } catch {
      if (signal.aborted) {
        return { ok: false, status: 499, error: 'Challenge generation was cancelled.' };
      }
      console.warn(`[API /api/challenges/generate] Network error contacting model ${model}.`);
    }
  }

  if (rateLimited) {
    return {
      ok: false,
      status: 429,
      error: 'Your Gemini key has reached its Google limit. Wait a moment and try again.',
    };
  }

  return {
    ok: false,
    status: 503,
    error: 'Google could not build a challenge right now. Please try again in a moment.',
  };
}

export async function POST(request: NextRequest) {
  try {
    let rateKey = `challenge-generate:ip:${clientIpFromRequest(request)}`;
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: 'Sign in to build a challenge with AI.' }, { status: 401 });
      }
      rateKey = `challenge-generate:user:${user.id}`;
    } else if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Sign in service is not configured.' }, { status: 503 });
    }

    const rate = checkRateLimit(rateKey, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Wait a minute and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    // Strict BYOK: never fall back to process.env.AI_API_KEY
    const userKey = request.headers.get(USER_AI_KEY_HEADER)?.trim() ?? '';
    if (!userKey) {
      return NextResponse.json(
        { error: 'Add your Google AI Studio Gemini key in Account settings first.', code: 'missing_key' },
        { status: 400 }
      );
    }
    if (!isAiKeyFormat(userKey)) {
      return NextResponse.json(
        { error: 'Your Gemini key does not look valid. Replace it in Account settings.', code: 'invalid_key' },
        { status: 400 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = generateSchema.safeParse(rawBody);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message || 'Check your challenge settings and try again.';
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const input = parsed.data;
    const basePrompt = generateChallengeAuthorPrompt({
      mode: input.mode,
      language: input.language,
      level: input.level,
      domain: input.mode === 'suggest' ? input.domain : undefined,
      challengeType: input.mode === 'suggest' ? input.challengeType : undefined,
      context: input.mode === 'idea' ? input.idea : undefined,
    });

    const strictPrompt = `${basePrompt}

OUTPUT FORMAT REMINDER:
Start your reply directly with ---METADATA--- and end with ---REFERENCE---.
Do not wrap the whole reply in markdown code fences and do not add intro text.`;

    const deadline = AbortSignal.timeout(BUILD_TIMEOUT_MS);
    const signal = AbortSignal.any([request.signal, deadline]);
    const first = await callGemini(userKey, strictPrompt, signal);
    if (!first.ok) {
      if (deadline.aborted && !request.signal.aborted) {
        return NextResponse.json(
          { error: 'The AI took too long to build this challenge. Please try again.' },
          { status: 504 }
        );
      }
      return NextResponse.json(
        { error: first.error, ...(first.status === 400 ? { code: 'invalid_key' } : {}) },
        { status: first.status }
      );
    }

    let candidate = stripOuterCodeFence(first.text);
    let validation = validateRawChallenge(candidate);

    // One automatic repair pass when Gemini misses a required tag or rule.
    if (!validation.valid && validation.fixPrompt && !signal.aborted) {
      const repairPrompt = `${validation.fixPrompt}

Here is the previous draft to repair. Keep the same topic and difficulty (${input.language}, level ${input.level}):
${candidate.slice(0, 30_000)}

Start your reply directly with ---METADATA--- and end with ---REFERENCE---. Do not wrap the whole reply in markdown code fences.`;
      const second = await callGemini(userKey, repairPrompt, signal);
      if (second.ok) {
        candidate = stripOuterCodeFence(second.text);
        validation = validateRawChallenge(candidate);
      }
    }

    if (!validation.valid || !validation.challenge) {
      return NextResponse.json(
        {
          error: 'The AI reply missed some required parts. Please try again.',
          validationErrors: validation.errors.slice(0, 5),
          rawText: candidate,
        },
        { status: 502 }
      );
    }

    const meta = validation.challenge.metadata;
    const fileCount = validation.challenge.files.filter((file) => !file.isAnswerFile).length;

    return NextResponse.json({
      rawText: candidate,
      metadata: {
        title: meta.title || '',
        topic: meta.topic || '',
        summary: meta.summary || '',
        language: meta.editableLanguage || input.language.toLowerCase(),
        level: meta.level || input.level,
        type: meta.type || input.challengeType || '',
        fileCount,
      },
    });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not build this challenge right now. Please try again.', 503);
    return NextResponse.json(body, { status });
  }
}
