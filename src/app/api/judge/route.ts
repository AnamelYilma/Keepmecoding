// Keep Me Coding - Server-Side AI Judge Route
// Evaluates user code submissions with Google AI Studio Gemini API or intelligent deterministic fallback

import { NextRequest, NextResponse } from 'next/server';
import { Challenge, ChallengeFile, JudgeResult, SolutionVariety } from '@/lib/types/challenge';
import { buildJudgeSystemPrompt, buildJudgeUserPrompt, JudgeMode } from '@/lib/judge/judge-prompt';
import { parseJudgeResponse } from '@/lib/judge/judge-parser';
import { evaluateSubmissionLocally } from '@/lib/judge/local-evaluator';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { normalizeSources } from '@/lib/challenges/library';
import { uuidSchema } from '@/lib/challenges/schemas';
import { checkRateLimit, clientIpFromRequest } from '@/lib/rate-limit';
import { apiErrorPayload } from '@/lib/errors';
import { recordPracticeEvent } from '@/lib/tracking';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { FREE_DAILY_CHECKS, USER_AI_KEY_HEADER, isAiKeyFormat, isRejectedKey } from '@/lib/ai-key';

interface JudgeRequestBody {
  challenge: Challenge;
  challengeId?: string;
  builtinId?: string;
  userFiles: ChallengeFile[];
  mode?: JudgeMode;
  userExplanation?: string;
}

// The whole prompt is what costs money, including tests and the reference sent with pasted challenges.
const MAX_PROMPT_CHARS = 300_000;

function ensureSolutionVarieties(
  result: JudgeResult,
  challenge: Challenge,
  authorReference?: string
): JudgeResult {
  const existing = result.solutions ?? [];
  const primaryRef = (authorReference || challenge.reference || '').trim();
  if (!primaryRef) return result;

  if (existing.length === 0) {
    return {
      ...result,
      solutions: [
        {
          title: 'Approach 1 - Reference Implementation',
          summary: 'Authoritative implementation satisfying the challenge specification.',
          code: primaryRef,
        },
      ],
    };
  }

  if (authorReference && !existing.some((s) => s.code.trim() === authorReference.trim())) {
    const updated: SolutionVariety[] = [
      {
        title: 'Approach 1 - Author Reference Solution',
        summary: 'Authoritative reference saved with this challenge.',
        code: authorReference.trim(),
      },
      ...existing,
    ];
    return { ...result, solutions: updated };
  }

  return result;
}

export async function POST(req: NextRequest) {
  try {
    let body: JudgeRequestBody;
    try {
      body = (await req.json()) as JudgeRequestBody;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    let { challenge } = body;
    const { challengeId, userFiles } = body;
    const mode: JudgeMode =
      body.mode === 'giveup' || body.mode === 'compare_explanation' ? body.mode : 'evaluate';
    const userExplanation = typeof body.userExplanation === 'string' ? body.userExplanation.slice(0, 2000) : undefined;

    let libraryAttempt: {
      id: string;
      userId: string;
      completedAt: string | null;
      admin: ReturnType<typeof createSupabaseAdminClient>;
      solution: { reference_solution: string; author_explanation: string; source_urls: unknown };
    } | null = null;

    let userId: string | null = null;
    let userClient: Awaited<ReturnType<typeof createSupabaseServerClient>> | null = null;
    let rateKey = `judge:ip:${clientIpFromRequest(req)}`;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: challengeId ? 'Sign in to submit a community challenge.' : 'Sign in to evaluate your code.' },
          { status: 401 }
        );
      }
      rateKey = `judge:user:${user.id}`;
      userClient = supabase;
      userId = user.id;

      if (challengeId) {
        if (!uuidSchema.safeParse(challengeId).success) {
          return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
        }
        if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
          return NextResponse.json({ error: 'Challenge library judging is not configured.' }, { status: 503 });
        }

        const { data: record, error: recordError } = await supabase
          .from('challenges')
          .select('owner_id,challenge')
          .eq('id', challengeId)
          .maybeSingle();
        if (recordError) {
          const { body: errBody, status } = apiErrorPayload(recordError, 'Could not load challenge.', 503);
          return NextResponse.json(errBody, { status });
        }
        if (!record) return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });

        const { data: attempt, error: attemptError } = await supabase
          .from('challenge_attempts')
          .select('challenge_id,completed_at')
          .eq('challenge_id', challengeId)
          .eq('solver_id', user.id)
          .maybeSingle();
        if (attemptError) {
          const { body: errBody, status } = apiErrorPayload(attemptError, 'Could not verify challenge attempt.', 503);
          return NextResponse.json(errBody, { status });
        }
        if (!attempt) {
          // Shared /studio?id= links never hit the start endpoint, so start the attempt here.
          // Idempotent: (challenge_id, solver_id) is the primary key, and RLS still decides who may start.
          const { error: startError } = await supabase
            .from('challenge_attempts')
            .insert({ challenge_id: challengeId, solver_id: user.id });
          if (startError?.code === '42501') {
            return NextResponse.json({ error: 'Start this challenge before submitting it.' }, { status: 403 });
          }
          if (startError && startError.code !== '23505') {
            const { body: errBody, status } = apiErrorPayload(startError, 'Could not start this challenge attempt.', 503);
            return NextResponse.json(errBody, { status });
          }
        }

        if (mode === 'compare_explanation' && !attempt?.completed_at && record.owner_id !== user.id) {
          return NextResponse.json(
            { error: 'Pass the challenge before comparing your explanation with the reference.' },
            { status: 403 }
          );
        }

        const admin = createSupabaseAdminClient();
        const { data: solution, error: solutionError } = await admin
          .from('challenge_solutions')
          .select('reference_solution,author_explanation,source_urls')
          .eq('challenge_id', challengeId)
          .maybeSingle();
        if (solutionError || !solution) return NextResponse.json({ error: 'Challenge solution is unavailable.' }, { status: 503 });

        challenge = { ...(record.challenge as Omit<Challenge, 'reference'>), reference: solution.reference_solution };
        libraryAttempt = {
          id: challengeId,
          userId: user.id,
          completedAt: attempt?.completed_at ?? null,
          admin,
          solution,
        };
      }
    } else if (challengeId) {
      return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
    } else if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Sign in service is not configured.' }, { status: 503 });
    }

    const rate = checkRateLimit(rateKey, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many judge submissions. Wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    if (!challenge || typeof challenge.task !== 'string' || !userFiles || !Array.isArray(userFiles)) {
      return NextResponse.json(
        { error: 'Invalid request payload: challenge and userFiles are required.' },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(challenge.tests) ||
      challenge.tests.some((t) => !t || typeof t !== 'object') ||
      (challenge.reference != null && typeof challenge.reference !== 'string')
    ) {
      return NextResponse.json({ error: 'Invalid request payload: challenge is malformed.' }, { status: 400 });
    }

    // Defensive validation: protect against oversized payloads and malformed file entries
    if (userFiles.length > 20) {
      return NextResponse.json(
        { error: 'Payload exceeds maximum allowed files (limit: 20).' },
        { status: 400 }
      );
    }

    if (userFiles.some((f) => !f || typeof f.path !== 'string' || typeof f.content !== 'string')) {
      return NextResponse.json(
        { error: 'Each submitted file must include a path and text content.' },
        { status: 400 }
      );
    }

    const totalPayloadChars =
      userFiles.reduce((acc, f) => acc + f.content.length, 0) +
      challenge.task.length;

    if (totalPayloadChars > 200_000) {
      return NextResponse.json(
        { error: 'Payload size exceeds allowable threshold.' },
        { status: 413 }
      );
    }

    const checkedChallenge = challenge;
    const builtin = challengeId ? undefined : SAMPLE_CHALLENGES.find((sample) => sample.id === body.builtinId);
    const finish = async (result: JudgeResult) => {
      if (userId && mode !== 'compare_explanation') {
        const language = checkedChallenge.metadata?.editableLanguage;
        await recordPracticeEvent({
          userId,
          challengeId,
          builtinId: builtin?.id,
          language: builtin?.language ?? (typeof language === 'string' ? language : ''),
          event: mode === 'giveup' ? 'giveup' : result.verdict === 'PASS' ? 'pass' : 'fail',
        });
      }
      return completeLibraryAttempt(result, libraryAttempt, checkedChallenge, mode);
    };

    // A user's own key is used for this request only. Never store it, log it, or fall back from it to the site's key.
    const userKey = req.headers.get(USER_AI_KEY_HEADER)?.trim();
    if (userKey && !isAiKeyFormat(userKey)) {
      return NextResponse.json({ error: 'Your Gemini key is not valid. Replace or remove it in Account settings.' }, { status: 400 });
    }
    const apiKey = userKey || process.env.AI_API_KEY?.trim();

    // Check if real key is configured (not missing, dummy, or placeholder)
    const isRealApiKey =
      Boolean(apiKey) &&
      !apiKey?.includes('your_') &&
      !apiKey?.includes('placeholder') &&
      !apiKey?.includes('dummy_');

    if (!isRealApiKey || !apiKey) {
      if (libraryAttempt && mode === 'evaluate') {
        return NextResponse.json(
          { error: 'The AI judge is temporarily unavailable right now. Please try again shortly.' },
          { status: 503 }
        );
      }
      const mockResult = evaluateSubmissionLocally(
        challenge,
        userFiles,
        'local-evaluator (mock: configure AI_API_KEY in .env.local for live Gemini)',
        { mode, userExplanation }
      );
      return await finish(mockResult);
    }

    // Google's -latest aliases follow model retirements, so the fallback list does not go stale; override via AI_MODEL to pin a version.
    const preferredModel = process.env.AI_MODEL?.trim() || 'gemini-flash-lite-latest';
    const modelsToTry = Array.from(new Set([preferredModel, 'gemini-flash-lite-latest', 'gemini-flash-latest']));
    const systemPrompt = buildJudgeSystemPrompt(mode);
    const userPrompt = buildJudgeUserPrompt({ challenge, userFiles, mode, userExplanation });
    if (userPrompt.length > MAX_PROMPT_CHARS) {
      return NextResponse.json({ error: 'Payload size exceeds allowable threshold.' }, { status: 413 });
    }

    // One use is counted per submission, however many models are tried. A user's own key has no daily limit here.
    if (userClient && !userKey) {
      const { data: allowed, error: quotaError } = await userClient.rpc('consume_judge_use', { p_limit: FREE_DAILY_CHECKS });
      if (quotaError) {
        console.error('[API /api/judge] consume_judge_use failed:', quotaError.code ?? 'unknown');
        return NextResponse.json(
          { error: 'The AI judge is temporarily unavailable right now. Please try again shortly.' },
          { status: 503 }
        );
      }
      if (!allowed) {
        return NextResponse.json(
          { error: `You have used today's ${FREE_DAILY_CHECKS} free AI checks. They reset at midnight UTC. To keep going, add your own Gemini key in Account settings.` },
          { status: 429 }
        );
      }
    }

    let rateLimited = false;
    let googleAnswered = false;
    for (const model of modelsToTry) {
      if (req.signal.aborted) break;
      const targetUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: AbortSignal.any([req.signal, AbortSignal.timeout(10_000)]),
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
              },
            ],
            generationConfig: { temperature: 0.15 },
          }),
        });

        if (res.ok) {
          const data = await res.json();
          googleAnswered = true;
          const rawResponseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawResponseText && rawResponseText.trim().length > 0) {
            const parsedJudgeResult = parseJudgeResponse(rawResponseText, model);
            if (mode === 'giveup') {
              parsedJudgeResult.gaveUp = true;
              parsedJudgeResult.verdict = 'FAIL';
            }
            return await finish(parsedJudgeResult);
          }
        } else {
          console.warn(`Model ${model} returned status ${res.status}.`);
          if (res.status === 429) rateLimited = true;
          if (userKey && isRejectedKey(res.status, await res.text())) {
            return NextResponse.json(
              { error: 'Google did not accept your Gemini key. Replace or remove it in Account settings.' },
              { status: 400 }
            );
          }
        }
      } catch (networkErr) {
        if (req.signal.aborted) {
          return NextResponse.json({ error: 'Evaluation cancelled.' }, { status: 499 });
        }
        console.warn(`Network error contacting model ${model}:`, networkErr);
      }
    }

    // Google failed, so the user gets the check back. A cancelled request or an unusable answer still counts.
    if (userId && !userKey && !googleAnswered && !req.signal.aborted) await refundJudgeUse(userId);

    if (rateLimited) {
      return NextResponse.json(
        {
          error: userKey
            ? 'Your Gemini key has reached its Google limit. Wait and try again, or remove the key in Account settings to use the free checks.'
            : 'The free AI checks are busy right now. Try again later, or add your own Gemini key in Account settings.',
        },
        { status: 429 }
      );
    }

    if (mode === 'evaluate' && (libraryAttempt || process.env.NODE_ENV === 'production')) {
      return NextResponse.json(
        { error: 'The AI judge is temporarily unavailable right now. Please try again shortly.' },
        { status: 503 }
      );
    }

    console.warn('External AI evaluation unavailable. Activating deterministic local evaluator.');
    const fallbackResult = evaluateSubmissionLocally(
      challenge,
      userFiles,
      'deterministic-engine (fallback: live AI service temporarily unavailable)',
      { mode, userExplanation }
    );
    return await finish(fallbackResult);
  } catch (err) {
    console.error('Unexpected error in Judge route.', err);
    const { body, status } = apiErrorPayload(err, 'Judge evaluation failed due to an unexpected internal error.');
    return NextResponse.json(body, { status });
  }
}

// Only the service role can refund; a refund that fails must not hide the judge's own error.
async function refundJudgeUse(userId: string) {
  try {
    const { error } = await createSupabaseAdminClient().rpc('refund_judge_use', { p_user_id: userId });
    if (error) console.error('[API /api/judge] refund_judge_use failed:', error.code ?? 'unknown');
  } catch {
    console.error('[API /api/judge] refund_judge_use could not run.');
  }
}

async function completeLibraryAttempt(
  result: JudgeResult,
  attempt: {
    id: string;
    userId: string;
    completedAt: string | null;
    admin: ReturnType<typeof createSupabaseAdminClient>;
    solution: { reference_solution: string; author_explanation: string; source_urls: unknown };
  } | null,
  challenge: Challenge,
  mode: JudgeMode
) {
  if (!attempt) {
    if (mode === 'evaluate' && result.verdict !== 'PASS') {
      const safeLocal = { ...result };
      delete (safeLocal as Partial<JudgeResult>).solutions;
      return NextResponse.json(safeLocal);
    }
    return NextResponse.json(ensureSolutionVarieties(result, challenge));
  }

  // On evaluate, protect library reference solutions until PASS
  if (mode === 'evaluate' && result.verdict !== 'PASS') {
    const safeResult = { ...result };
    delete (safeResult as Partial<JudgeResult>).fix;
    delete (safeResult as Partial<JudgeResult>).solutions;
    return NextResponse.json(safeResult);
  }

  // On first PASS during evaluate (not giveup), record completion timestamp without overwriting earlier pass date
  if (mode === 'evaluate' && result.verdict === 'PASS' && !attempt.completedAt) {
    const { error } = await attempt.admin
      .from('challenge_attempts')
      .update({ completed_at: new Date().toISOString() })
      .eq('challenge_id', attempt.id)
      .eq('solver_id', attempt.userId)
      .is('completed_at', null);
    if (error) {
      return NextResponse.json(
        { error: 'Your solution passed, but completion could not be recorded. Please try again.' },
        { status: 503 }
      );
    }
  }

  const sources = normalizeSources(attempt.solution.source_urls) ?? [];
  const enriched = ensureSolutionVarieties(result, challenge, attempt.solution.reference_solution);
  return NextResponse.json({
    ...enriched,
    authorLearning: {
      explanation: attempt.solution.author_explanation,
      referenceSolution: attempt.solution.reference_solution,
      sources,
    },
  });
}
