'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  KeyRound,
  Loader2,
  Save,
  Terminal,
} from 'lucide-react';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';
import { EXTERNAL_AI_CHATS, PromptCopiedDialog } from '@/components/common/PromptCopiedDialog';
import { generateChallengeAuthorPrompt, LEVEL_DEPTHS } from '@/lib/prompts/master-prompt';
import { USER_AI_KEY_HEADER } from '@/lib/ai-key';
import { loadAiKey } from '@/lib/storage/ai-key';
import AppNav from '@/components/navigation/AppNav';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CustomSelect, SelectOption } from '@/components/ui/CustomSelect';

const AI_KEY_RETURN_PATH = '/challenges/create?method=ai';
const AI_KEY_SETTINGS_URL = `/settings/account?next=${encodeURIComponent(AI_KEY_RETURN_PATH)}#ai-key`;
const GOOGLE_AI_STUDIO_URL = 'https://aistudio.google.com/apikey';

const fieldClass = 'w-full min-h-11 border border-control bg-canvas px-3 py-2 text-base text-foreground outline-none placeholder:text-secondary focus-visible:ring-2 focus-visible:ring-brand-primary';
const labelClass = 'mb-2 block font-medium';
const primaryButton =
  'inline-flex min-h-14 cursor-pointer items-center gap-3 bg-brand-primary px-7 text-lg font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-40';
const secondaryButton =
  'inline-flex min-h-12 cursor-pointer items-center gap-2 border border-control bg-canvas px-5 text-base font-medium text-foreground hover:bg-surface-hover';

// The tagged blocks every challenge needs, in plain words.
const REPLY_PARTS = [
  { label: 'Details', tag: /---\s*METADATA/i },
  { label: 'Task', tag: /---\s*TASK/i },
  { label: 'Files', tag: /---\s*(ANSWER_)?FILE/i },
  { label: 'Tests', tag: /---\s*TEST/i },
  { label: 'Answer', tag: /---\s*REFERENCE/i },
];

function subscribeKeyStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('focus', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('focus', callback);
  };
}

/** One full-width step: number and instruction on the left, the controls on the right. */
function Step({ id, number, title, text, light, children }: { id: string; number: number; title: string; text: string; light?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={light ? 'bg-[#f4f4f5] text-[#09090b]' : undefined}>
      <div className="mx-auto grid max-w-[1600px] gap-x-16 gap-y-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:px-12 lg:py-20">
        <div>
          <span aria-hidden="true" className={`kmc-display block text-[7rem] leading-[0.8]! max-lg:text-[5rem] ${light ? '' : 'text-brand-primary'}`}>{number}</span>
          <h2 className="mt-5 text-[2rem]!">{title}</h2>
          <p className="mt-3 max-w-[36ch] text-lg">{text}</p>
        </div>
        <div className={`min-w-0 ${light ? '' : 'border border-t-4 border-border-subtle border-t-brand-primary bg-surface p-5 sm:p-8 [&_button[aria-haspopup]]:min-h-13 [&_button[aria-haspopup]]:px-4 [&_button[aria-haspopup]]:text-base [&_input]:min-h-13 [&_input]:px-4'}`}>{children}</div>
      </div>
    </section>
  );
}

function Choice({ selected, onClick, title, text }: { selected: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="group flex cursor-pointer items-start gap-3 border border-control p-4 text-left hover:bg-surface-hover aria-pressed:border-brand-primary aria-pressed:bg-brand-primary aria-pressed:text-brand-primary-foreground"
    >
      <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full! border-2 border-current">
        {selected && <span className="size-3 rounded-full! bg-current" />}
      </span>
      <span>
        <span className="block text-lg font-semibold">{title}</span>
        <span className="mt-1 block text-secondary group-aria-pressed:text-inherit">{text}</span>
      </span>
    </button>
  );
}

const DOMAIN_OPTIONS: SelectOption<string>[] = [
  { value: 'Auth, JWT & Sessions', label: 'Auth, JWT & Sessions' },
  { value: 'Backend API & Middleware', label: 'Backend API & Middleware' },
  { value: 'Database & SQL Schemas', label: 'Database & SQL Schemas' },
  { value: 'Frontend UI & Forms', label: 'Frontend UI & Forms' },
  { value: 'State & Async Race Conditions', label: 'State & Async Race Conditions' },
  { value: 'Distributed Systems & Workers', label: 'Distributed Systems & Workers' },
  { value: 'Data Security & Hardening', label: 'Data Security & Hardening' },
  { value: 'Other', label: 'Other', description: 'Name your own area' },
];

const CHALLENGE_TYPE_OPTIONS: SelectOption<string>[] = [
  { value: 'Fix Bug', label: 'Fix Bug', description: 'Debug production issue' },
  { value: 'Build Feature', label: 'Build Feature', description: 'Implement missing contract' },
  { value: 'Code Review', label: 'Code Review', description: 'Find hidden bugs or auth gaps in AI-written code' },
  { value: 'Refactor & Clean Code', label: 'Refactor', description: 'Clean & optimize architecture' },
  { value: 'Security Hardening', label: 'Security Hardening', description: 'Patch vulnerability' },
  { value: 'Other', label: 'Other', description: 'Name your own type' },
];

const LANGUAGE_OPTIONS: SelectOption<string>[] = [
  { value: 'TypeScript', label: 'TypeScript' },
  { value: 'JavaScript', label: 'JavaScript' },
  { value: 'Python', label: 'Python' },
  { value: 'Go', label: 'Go' },
  { value: 'Rust', label: 'Rust' },
];

// A level sets how big and how strict the challenge is, never its topic.
const LEVEL_OPTIONS: SelectOption<number>[] = Array.from({ length: 12 }, (_, index) => {
  const lvl = index + 1;
  const depth = LEVEL_DEPTHS.find((d) => lvl <= d.max) ?? LEVEL_DEPTHS[LEVEL_DEPTHS.length - 1];
  return {
    value: lvl,
    label: `Level ${lvl} (${depth.label})`,
    description: depth.summary,
  };
});

function scrollAndFocus(sectionId: string, focusId?: string) {
  const section = document.getElementById(sectionId);
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (focusId) {
    window.setTimeout(() => {
      document.getElementById(focusId)?.focus({ preventScroll: true });
    }, 300);
  }
}

export default function ChallengeCreatorPage({
  userId = null,
  initialMethod = null,
  keySaved = false,
}: {
  userId?: string | null;
  initialMethod?: 'ai' | 'manual' | null;
  keySaved?: boolean;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<'ai' | 'manual'>(initialMethod ?? 'manual');
  const [mode, setMode] = useState<'idea' | 'suggest'>('suggest');
  const [domain, setDomain] = useState('Auth, JWT & Sessions');
  const [customDomain, setCustomDomain] = useState('');
  const effectiveDomain = domain === 'Other' ? customDomain.trim() : domain;
  const [challengeType, setChallengeType] = useState('Fix Bug');
  const [customType, setCustomType] = useState('');
  const effectiveType = challengeType === 'Other' ? customType.trim() : challengeType;
  const [language, setLanguage] = useState('TypeScript');
  const [level, setLevel] = useState(3);
  const [ideaText, setIdeaText] = useState('');

  const [promptCopied, setPromptCopied] = useState(false);
  const [copiedDialogOpen, setCopiedDialogOpen] = useState(false);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [generateErrorNeedsKey, setGenerateErrorNeedsKey] = useState(false);
  const [generateMessage, setGenerateMessage] = useState('');
  const [replaceOpen, setReplaceOpen] = useState(false);
  const generateAbortRef = useRef<AbortController | null>(null);
  useEffect(() => () => generateAbortRef.current?.abort(), []);

  const [rawText, setRawText] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [topic, setTopic] = useState('');
  const [reason, setReason] = useState('');
  const [learningGoal, setLearningGoal] = useState('');
  const [explanation, setExplanation] = useState('');
  const [sourcesText, setSourcesText] = useState('');
  const [visibility, setVisibility] = useState<'temporary' | 'private' | 'public'>('temporary');
  const [showOptionalReflections, setShowOptionalReflections] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // Only the last 4 characters are surfaced in React state; the full key is read directly on submit.
  const keyEnding = useSyncExternalStore(
    subscribeKeyStorage,
    () => loadAiKey(userId).slice(-4),
    () => ''
  );
  const hasAiKey = keyEnding.length > 0;

  const validation = useMemo(() => (rawText.trim() ? validateRawChallenge(rawText) : null), [rawText]);
  const prompt = useMemo(
    () =>
      mode === 'idea'
        ? generateChallengeAuthorPrompt({ mode, language, level })
        : generateChallengeAuthorPrompt({ mode, language, level, domain: effectiveDomain, challengeType: effectiveType }),
    [mode, language, level, effectiveDomain, effectiveType]
  );

  // Prefill empty Title, Topic and Summary when a pasted or generated challenge becomes valid.
  function applyGeneratedOrPastedText(nextText: string, overwriteMeta = false) {
    setRawText(nextText);
    const result = nextText.trim() ? validateRawChallenge(nextText) : null;
    if (!result?.valid || !result.challenge) return;
    const meta = result.challenge.metadata;
    const taskFirstLine = result.challenge.task
      .split('\n')[0]
      .replace(/^#+\s*/, '')
      .replace(/^TASK:\s*/i, '')
      .replace(/^[A-Z_]+:\s*/, '')
      .trim();

    if (overwriteMeta || !title) {
      const extractedTitle = meta.title || taskFirstLine;
      if (extractedTitle) setTitle(extractedTitle.slice(0, 100));
    }
    if (overwriteMeta || !topic) {
      const extractedTopic =
        meta.topic ||
        (mode === 'suggest' ? effectiveDomain : '') ||
        (meta.editableLanguage && meta.type ? `${meta.editableLanguage} ${meta.type}` : '');
      if (extractedTopic) setTopic(extractedTopic.slice(0, 80));
    }
    if (overwriteMeta || !summary) {
      const extractedSummary =
        meta.summary ||
        `Practice ${meta.type || 'web engineering'} in ${meta.editableLanguage || language} with production tests.`;
      if (extractedSummary) setSummary(extractedSummary.slice(0, 300));
    }
  }

  function handleChooseAiMethod() {
    setGenerateError('');
    setGenerateErrorNeedsKey(false);
    if (!loadAiKey(userId)) {
      router.push(AI_KEY_SETTINGS_URL);
      return;
    }
    setMethod('ai');
    window.setTimeout(() => scrollAndFocus('get-prompt'), 50);
  }

  function handleChooseManualMethod() {
    generateAbortRef.current?.abort();
    setMethod('manual');
    setGenerateError('');
    setGenerateErrorNeedsKey(false);
    window.setTimeout(() => scrollAndFocus('get-prompt'), 50);
  }

  async function copyPrompt() {
    if (await copyText(prompt)) {
      setManualCopyText(null);
      setPromptCopied(true);
      setCopiedDialogOpen(true);
    } else {
      setPromptCopied(false);
      setCopiedDialogOpen(false);
      setManualCopyText(prompt);
    }
  }

  async function handleGenerateWithAi(replaceConfirmed = false) {
    if (generating) return;
    setReplaceOpen(false);
    setGenerateError('');
    setGenerateErrorNeedsKey(false);
    setGenerateMessage('');

    const apiKey = loadAiKey(userId);
    if (!apiKey) {
      router.push(AI_KEY_SETTINGS_URL);
      return;
    }

    if (mode === 'idea' && ideaText.trim().length < 8) {
      setGenerateError('Write a short sentence about the bug, feature, or topic you want to practice.');
      document.getElementById('ai-idea-input')?.focus();
      return;
    }
    if (mode === 'suggest' && (!effectiveDomain || !effectiveType)) {
      setGenerateError('Choose or type both a topic and a kind of work.');
      return;
    }

    if (rawText.trim() && !replaceConfirmed) {
      setReplaceOpen(true);
      return;
    }

    const controller = new AbortController();
    generateAbortRef.current = controller;
    setGenerating(true);
    try {
      const res = await fetch('/api/challenges/generate', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          [USER_AI_KEY_HEADER]: apiKey,
        },
        body: JSON.stringify({
          mode,
          language,
          level,
          domain: mode === 'suggest' ? effectiveDomain : undefined,
          challengeType: mode === 'suggest' ? effectiveType : undefined,
          idea: mode === 'idea' ? ideaText.trim() : undefined,
        }),
      });
      const body = await readJsonSafely(res);
      if (controller.signal.aborted) return;

      if (!res.ok) {
        const rawFallback = typeof body?.rawText === 'string' ? body.rawText : '';
        // A broken draft never replaces a challenge that works.
        const keepCurrent = Boolean(validation?.valid);
        if (rawFallback && !keepCurrent) {
          applyGeneratedOrPastedText(rawFallback);
        }
        const message = responseErrorMessage(body, res.status, 'Could not build this challenge right now.');
        const draftNote = !rawFallback ? '' : keepCurrent ? ' Your earlier challenge is still in Step 2.' : ' The unfinished reply is in Step 2.';
        setGenerateError(message + draftNote);
        const code = typeof body?.code === 'string' ? body.code : '';
        if (code === 'missing_key' || code === 'invalid_key') {
          setGenerateErrorNeedsKey(true);
        }
        return;
      }

      const generatedRaw = typeof body?.rawText === 'string' ? body.rawText : '';
      if (!generatedRaw) {
        setGenerateError('The AI returned an empty reply. Please try again.');
        return;
      }

      applyGeneratedOrPastedText(generatedRaw, true);
      const count = validateRawChallenge(generatedRaw).challenge?.files.filter((file) => !file.isAnswerFile).length ?? 0;
      setGenerateMessage(
        `Challenge ready with ${count} ${count === 1 ? 'file' : 'files'}. Review it in Step 2 or choose how to use it in Step 3.`
      );
      window.setTimeout(() => scrollAndFocus('use-challenge'), 150);
    } catch (cause) {
      if (controller.signal.aborted) return; // user cancelled: no error card
      setGenerateError(humanizeClientError(cause, 'Could not build this challenge right now. Please try again.'));
    } finally {
      setGenerating(false);
    }
  }

  function parseSources() {
    return sourcesText.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
      const [label, ...rest] = line.split('|');
      const value = rest.length ? rest.join('|').trim() : label.trim();
      return { label: rest.length ? label.trim() : value, url: value };
    });
  }

  async function saveChallenge(event?: FormEvent<HTMLFormElement>) {
    if (event) event.preventDefault();
    // Enter in a field or a fast second click must not send a second save.
    if (saving) return;
    setError('');
    setSaved(false);
    if (!validation?.valid || !validation.challenge) {
      setError('Add a valid tagged challenge in Step 2 first before proceeding.');
      return;
    }

    if (visibility === 'temporary') {
      sessionStorage.setItem('active_workspace_challenge', JSON.stringify({ ...validation.challenge, reference: '' }));
      sessionStorage.setItem('pending_challenge', JSON.stringify({ ...validation.challenge, reference: '' }));
      sessionStorage.removeItem('active_workspace_id');
      sessionStorage.removeItem('pending_challenge_id');
      router.push('/studio');
      return;
    }

    setSaving(true);
    try {
      const taskFirstLine = validation.challenge.task
        .split('\n')[0]
        .replace(/^#+\s*/, '')
        .replace(/^TASK:\s*/i, '')
        .replace(/^[A-Z_]+:\s*/, '')
        .trim();
      const finalTitle = title.trim() || validation.challenge.metadata.title || taskFirstLine || `${validation.challenge.metadata.editableLanguage} Practice Challenge`;
      const finalTopic = topic.trim() || validation.challenge.metadata.topic || (mode === 'suggest' ? effectiveDomain : '') || 'Web Engineering';
      const finalSummary = summary.trim() || validation.challenge.metadata.summary || `Practice ${finalTopic} in ${validation.challenge.metadata.editableLanguage}.`;

      const response = await fetch('/api/challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          title: finalTitle,
          summary: finalSummary,
          topic: finalTopic,
          reason,
          learningGoal,
          explanation,
          sources: parseSources(),
          visibility,
        }),
      });
      const body = await readJsonSafely(response);
      if (!response.ok || !body || typeof body.id !== 'string' || !body.id) {
        throw new Error(responseErrorMessage(body, response.status, 'Could not save this challenge.'));
      }
      setSaved(true);
      router.push(`/challenges/${body.id}`);
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not save this challenge. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  const steps =
    method === 'ai'
      ? [
          { id: 'get-prompt', title: 'Describe it', hint: 'We build it with AI', done: Boolean(generateMessage) || Boolean(validation?.valid) },
          { id: 'paste-challenge', title: 'Review the reply', hint: 'Check or edit it', done: Boolean(validation?.valid) },
          { id: 'use-challenge', title: 'Solve or share it', hint: 'You choose who sees it', done: saved },
        ]
      : [
          { id: 'get-prompt', title: 'Copy a prompt', hint: 'Send it to an AI chat', done: promptCopied || Boolean(rawText.trim()) },
          { id: 'paste-challenge', title: 'Paste the reply', hint: 'From ChatGPT, Gemini, or Claude', done: Boolean(validation?.valid) },
          { id: 'use-challenge', title: 'Solve or share it', hint: 'You choose who sees it', done: saved },
        ];

  const fileCount = validation?.challenge?.files.filter((file) => !file.isAnswerFile).length ?? 0;
  const isPublic = visibility === 'public';
  const canSubmitAi = !generating && (mode === 'idea' ? ideaText.trim().length >= 8 : Boolean(effectiveDomain && effectiveType));

  const methodCardBase =
    'group flex h-full cursor-pointer flex-col justify-between gap-4 border-2 border-[#09090b] p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090b]';

  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col bg-canvas font-sans text-foreground">
      <AppNav />
      <main className="flex-1">
        <header className="kmc-mint">
          <div className="mx-auto max-w-[1600px] px-4 pb-8 pt-4 sm:px-6 lg:px-12 lg:pb-12">
            <div className="flex items-end justify-between gap-6">
              <div>
                <Link href="/challenges" className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
                  <ArrowLeft size={18} aria-hidden="true" /> All challenges
                </Link>
                <h1 className="mt-4">Create a challenge</h1>
                <p className="mt-3 max-w-[54ch] text-lg">
                  Pick the easiest way for you to build a practice challenge.
                </p>
              </div>
              <Image
                src="/images/seated-thinker.webp"
                alt=""
                width={1005}
                height={1084}
                sizes="160px"
                priority
                className="pointer-events-none h-32 w-auto shrink-0 opacity-60 grayscale max-lg:hidden"
              />
            </div>

            {/* 3 clear creation methods */}
            <div role="group" aria-label="Choose how to create your challenge" className="mt-7 grid gap-4 md:grid-cols-3">
              <button
                type="button"
                aria-pressed={method === 'ai'}
                onClick={handleChooseAiMethod}
                className={`${methodCardBase} ${
                  method === 'ai'
                    ? 'bg-[#09090b] text-[#f4f4f5]'
                    : 'bg-transparent text-[#09090b] hover:bg-[#09090b]/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-lg font-semibold">
                      <Cpu size={20} aria-hidden="true" />
                      <span>Build here with AI</span>
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase tracking-wide">
                      1
                    </span>
                  </div>
                  <p className={`text-sm leading-relaxed ${method === 'ai' ? 'text-[#d4d4d8]' : 'text-[#1b2a23]'}`}>
                    Tell us the kind of challenge and language. We build it right here using your Google AI Studio key.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
                  <span>
                    {hasAiKey
                      ? method === 'ai'
                        ? `Selected (key ending in ${keyEnding})`
                        : `Use key ending in ${keyEnding}`
                      : 'Add Google AI Studio key first'}
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                aria-pressed={method === 'manual'}
                onClick={handleChooseManualMethod}
                className={`${methodCardBase} ${
                  method === 'manual'
                    ? 'bg-[#09090b] text-[#f4f4f5]'
                    : 'bg-transparent text-[#09090b] hover:bg-[#09090b]/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-lg font-semibold">
                      <Copy size={20} aria-hidden="true" />
                      <span>Copy and paste (Manual)</span>
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase tracking-wide">
                      2
                    </span>
                  </div>
                  <p className={`text-sm leading-relaxed ${method === 'manual' ? 'text-[#d4d4d8]' : 'text-[#1b2a23]'}`}>
                    Copy our prompt, ask ChatGPT, Gemini, or Claude about what you want, and paste the reply back here.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
                  <span>{method === 'manual' ? 'Selected (no API key needed)' : 'No API key needed'}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </button>

              <Link
                href="/mcp"
                className={`${methodCardBase} bg-transparent text-[#09090b] hover:bg-[#09090b]/10`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-lg font-semibold">
                      <Terminal size={20} aria-hidden="true" />
                      <span>Connect an agent (MCP)</span>
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase tracking-wide">
                      3
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#1b2a23]">
                    Use Claude Code, Cursor, or Codex? Your agent builds and saves private challenges directly to your account.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
                  <span>Open MCP setup</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            </div>

            <nav aria-label="Steps" className="mt-8">
              <ol className="grid gap-x-8 md:grid-cols-3">
                {steps.map((step, index) => (
                  <li key={step.id}>
                    <a href={`#${step.id}`} className="flex min-h-16 items-center gap-4 border-t-2 border-[#09090b] py-3 hover:bg-[#09090b]/10">
                      <span className="grid size-10 shrink-0 place-items-center bg-[#09090b] text-lg font-bold text-[#f4f4f5]">
                        {step.done ? <Check size={20} aria-label="Done" /> : index + 1}
                      </span>
                      <span>
                        <span className="block text-lg font-semibold">{step.title}</span>
                        <span className="block text-secondary">{step.hint}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </header>

        {method === 'ai' ? (
          <Step
            id="get-prompt"
            number={1}
            title="Build with AI"
            text="Choose what you want to practice and click Build challenge. We use your own Google AI Studio key and never store it on our server."
          >
            {keySaved && hasAiKey && (
              <p role="status" className="mb-6 flex items-start gap-2 border-l-4 border-status-pass bg-canvas p-4 text-sm text-foreground">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-status-pass" aria-hidden="true" />
                <span>Your Gemini key is saved in this browser. Pick your challenge details below and click Build challenge.</span>
              </p>
            )}

            {!hasAiKey ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <KeyRound size={22} className="mt-0.5 shrink-0 text-brand-primary" aria-hidden="true" />
                  <div className="space-y-1">
                    <h3 className="text-xl font-semibold">Add your Google AI Studio key first</h3>
                    <p className="text-base leading-relaxed text-secondary">
                      To build challenges right inside Keep Me Coding, add your own free Gemini key in Account settings.
                      Once it saves, we will bring you right back here.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link href={AI_KEY_SETTINGS_URL} className={primaryButton}>
                    <KeyRound size={18} aria-hidden="true" />
                    <span>Add your Gemini key</span>
                  </Link>
                  <button type="button" onClick={handleChooseManualMethod} className={secondaryButton}>
                    Use Copy and paste instead
                  </button>
                </div>
                <p className="text-sm text-secondary">
                  Need a key?{' '}
                  <a href={GOOGLE_AI_STUDIO_URL} target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-4 hover:decoration-2">
                    Get one from Google AI Studio
                  </a>
                  . Your key stays in your browser and is never saved on our server.
                </p>
              </div>
            ) : (
              <>
                <div role="group" aria-label="How to pick the problem" className="grid gap-3 sm:grid-cols-2">
                  <Choice
                    selected={mode === 'suggest'}
                    onClick={() => {
                      setMode('suggest');
                      setGenerateError('');
                    }}
                    title="Give me a problem"
                    text="Pick a topic and the AI invents a realistic one."
                  />
                  <Choice
                    selected={mode === 'idea'}
                    onClick={() => {
                      setMode('idea');
                      setGenerateError('');
                    }}
                    title="I have my own idea"
                    text="Write the bug, feature, or topic you want to practice."
                  />
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {mode === 'suggest' ? (
                    <>
                      <div>
                        <span className={labelClass}>Topic</span>
                        <CustomSelect value={domain} onChange={setDomain} options={DOMAIN_OPTIONS} aria-label="Topic" />
                        {domain === 'Other' && (
                          <input value={customDomain} onChange={(event) => setCustomDomain(event.target.value)} maxLength={40} aria-label="Your topic" placeholder="For example: Payments" className={`${fieldClass} mt-2`} />
                        )}
                      </div>
                      <div>
                        <span className={labelClass}>Kind of work</span>
                        <CustomSelect value={challengeType} onChange={setChallengeType} options={CHALLENGE_TYPE_OPTIONS} aria-label="Kind of work" />
                        {challengeType === 'Other' && (
                          <input value={customType} onChange={(event) => setCustomType(event.target.value)} maxLength={40} aria-label="Your kind of work" placeholder="For example: Performance tuning" className={`${fieldClass} mt-2`} />
                        )}
                      </div>
                    </>
                  ) : (
                    <label className="block sm:col-span-2">
                      <span className={labelClass}>What do you want to practice?</span>
                      <textarea
                        id="ai-idea-input"
                        value={ideaText}
                        onChange={(event) => {
                          setIdeaText(event.target.value);
                          setGenerateError('');
                        }}
                        maxLength={1500}
                        placeholder="For example: A Go HTTP handler that accepts duplicate webhook retries, and I want to make it safe with an idempotency key."
                        className={`${fieldClass} min-h-28`}
                      />
                    </label>
                  )}
                  <div>
                    <span className={labelClass}>Language</span>
                    <CustomSelect value={language} onChange={setLanguage} options={LANGUAGE_OPTIONS} aria-label="Language" />
                  </div>
                  <div>
                    <span className={labelClass}>Level</span>
                    <CustomSelect value={level} onChange={setLevel} options={LEVEL_OPTIONS} aria-label="Level" />
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <button
                    type="button"
                    disabled={!canSubmitAi}
                    onClick={() => void handleGenerateWithAi()}
                    className={primaryButton}
                  >
                    {generating ? <Loader2 size={20} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Cpu size={20} aria-hidden="true" />}
                    <span>{generating ? 'Building challenge…' : 'Build challenge'}</span>
                  </button>
                  {generating && (
                    <button type="button" onClick={() => generateAbortRef.current?.abort()} className={secondaryButton}>
                      Cancel
                    </button>
                  )}
                  <p role="status" className="text-sm text-foreground empty:hidden">
                    {generating ? 'This can take up to 90 seconds.' : ''}
                  </p>
                  <p className="text-sm text-secondary">
                    Using your key ending in <span className="font-mono text-foreground">{keyEnding}</span>.{' '}
                    <Link href={AI_KEY_SETTINGS_URL} className="text-foreground underline underline-offset-4 hover:decoration-2">
                      Change key
                    </Link>
                  </p>
                </div>

                {generateError && (
                  <div role="alert" className="mt-6 space-y-3 border-l-4 border-[#ee4b10] bg-canvas p-4">
                    <p className="flex items-start gap-2 text-sm text-status-fail">
                      <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{generateError}</span>
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {generateErrorNeedsKey && (
                        <Link href={AI_KEY_SETTINGS_URL} className={secondaryButton}>
                          Update Gemini key
                        </Link>
                      )}
                      <button type="button" onClick={handleChooseManualMethod} className={secondaryButton}>
                        Use Copy and paste instead
                      </button>
                    </div>
                  </div>
                )}

                {generateMessage && (
                  <p role="status" aria-live="polite" className="mt-6 flex items-start gap-2 text-base font-medium text-status-pass">
                    <CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{generateMessage}</span>
                  </p>
                )}

                <p className="mt-6 border-t border-border-subtle pt-4 text-sm text-secondary">
                  Use Claude Code, Cursor, or Codex?{' '}
                  <Link href="/mcp" className="font-medium text-foreground underline underline-offset-4 hover:decoration-2">
                    Try MCP
                  </Link>
                  {' '}so your coding agent creates challenges for you automatically.
                </p>
              </>
            )}
          </Step>
        ) : (
          <Step
            id="get-prompt"
            number={1}
            title="Copy a prompt"
            text="Choose what you want to practice. Copy the prompt, open ChatGPT, Gemini, or Claude, and ask for your challenge."
          >
            <div role="group" aria-label="How to pick the problem" className="grid gap-3 sm:grid-cols-2">
              <Choice selected={mode === 'suggest'} onClick={() => setMode('suggest')} title="Give me a problem" text="Pick a topic and the AI invents a realistic one." />
              <Choice selected={mode === 'idea'} onClick={() => setMode('idea')} title="I have my own idea" text="The AI asks you about your bug or topic first." />
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {mode === 'suggest' && (
                <>
                  <div>
                    <span className={labelClass}>Topic</span>
                    <CustomSelect value={domain} onChange={setDomain} options={DOMAIN_OPTIONS} aria-label="Topic" />
                    {domain === 'Other' && (
                      <input value={customDomain} onChange={(event) => setCustomDomain(event.target.value)} maxLength={40} aria-label="Your topic" placeholder="For example: Payments" className={`${fieldClass} mt-2`} />
                    )}
                  </div>
                  <div>
                    <span className={labelClass}>Kind of work</span>
                    <CustomSelect value={challengeType} onChange={setChallengeType} options={CHALLENGE_TYPE_OPTIONS} aria-label="Kind of work" />
                    {challengeType === 'Other' && (
                      <input value={customType} onChange={(event) => setCustomType(event.target.value)} maxLength={40} aria-label="Your kind of work" placeholder="For example: Performance tuning" className={`${fieldClass} mt-2`} />
                    )}
                  </div>
                </>
              )}
              <div>
                <span className={labelClass}>Language</span>
                <CustomSelect value={language} onChange={setLanguage} options={LANGUAGE_OPTIONS} aria-label="Language" />
              </div>
              <div>
                <span className={labelClass}>Level</span>
                <CustomSelect value={level} onChange={setLevel} options={LEVEL_OPTIONS} aria-label="Level" />
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" disabled={mode === 'suggest' && (!effectiveType || !effectiveDomain)} onClick={() => void copyPrompt()} className={primaryButton}>
                {promptCopied ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
                {promptCopied ? 'Copied. Show steps' : 'Copy prompt'}
              </button>
              <p role="status" aria-live="polite" className="text-secondary">
                {promptCopied ? 'Prompt copied. Open ChatGPT, Gemini, or Claude below and paste it.' : ''}
              </p>
            </div>

            {manualCopyText && (
              <div className="mt-4">
                <ManualCopyFallback label="Challenge prompt" text={manualCopyText} onClose={() => setManualCopyText(null)} />
              </div>
            )}

            {/* Clear always-visible guide directly beneath the button */}
            <div className="mt-6 space-y-3 border border-border-subtle bg-canvas p-4 sm:p-5">
              <p className="font-semibold text-foreground">Where to paste your prompt</p>
              <p className="text-sm leading-relaxed text-secondary">
                {mode === 'idea'
                  ? 'Open an AI chat, paste the prompt, and tell the AI what bug, feature, or topic you want. Then copy its whole reply back into Step 2.'
                  : 'Open an AI chat, paste the prompt, and ask for any tweaks you want. Then copy its whole reply back into Step 2.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {EXTERNAL_AI_CHATS.map((ai) => (
                  <a
                    key={ai.id}
                    href={ai.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 border border-control bg-surface px-4 text-sm font-semibold text-foreground hover:border-brand-primary hover:bg-surface-hover"
                  >
                    <span>Open {ai.name}</span>
                    <ExternalLink size={14} className="text-secondary" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            <p className="mt-5 border-t border-border-subtle pt-4 text-sm text-secondary">
              Rather build right here without switching tabs?{' '}
              <button
                type="button"
                onClick={handleChooseAiMethod}
                className="cursor-pointer font-medium text-foreground underline underline-offset-4 hover:decoration-2"
              >
                Try Build here with AI
              </button>
              . Use a coding agent?{' '}
              <Link href="/mcp" className="font-medium text-foreground underline underline-offset-4 hover:decoration-2">
                Connect MCP
              </Link>
              .
            </p>
          </Step>
        )}

        <form onSubmit={saveChallenge}>
          <Step
            id="paste-challenge"
            number={2}
            title={method === 'ai' ? 'Review the reply' : 'Paste the reply'}
            text={
              method === 'ai'
                ? 'Your generated challenge appears here. You do not need to change it unless you want to edit something.'
                : 'Copy everything the AI answered and paste it here. You do not need to change it.'
            }
            light
          >
            <label className="block">
              <span className="sr-only">Reply from your AI</span>
              <textarea
                id="paste-challenge-textarea"
                className="min-h-72 w-full border-2 border-[#09090b] bg-white p-4 font-mono text-sm leading-6 text-[#09090b] outline-none placeholder:text-[#52525b] focus-visible:outline-4 focus-visible:outline-offset-0 focus-visible:outline-[#88bda4]"
                required
                readOnly={generating}
                value={rawText}
                onChange={(event) => applyGeneratedOrPastedText(event.target.value)}
                placeholder="Paste the whole reply here"
              />
            </label>

            <p className="mt-5 font-semibold">We look for these five parts</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {REPLY_PARTS.map((part) => {
                const found = Boolean(validation?.valid) || part.tag.test(rawText);
                return (
                  <li key={part.label} className={`inline-flex min-h-10 items-center gap-2 border border-[#09090b] px-3 ${found ? 'bg-[#88bda4] font-semibold' : ''}`}>
                    {found && <Check size={18} aria-hidden="true" />}
                    {part.label}
                    {found && <span className="sr-only"> found</span>}
                  </li>
                );
              })}
            </ul>

            <div role="status">
              {validation?.valid && (
                <p className="mt-6 flex items-center gap-3 text-lg font-semibold">
                  <Check size={24} aria-hidden="true" />
                  {`Ready to use, with ${fileCount} ${fileCount === 1 ? 'file' : 'files'}. Go to step 3.`}
                </p>
              )}
              {validation && !validation.valid && (
                <div className="mt-6 border-l-4 border-[#ee4b10] pl-4">
                  <p className="font-semibold">Something is missing. Ask the AI to fix this, then paste again:</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {validation.errors.slice(0, 5).map((message) => (
                      <li key={message} className="break-words">{message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Step>

          <Step id="use-challenge" number={3} title="Solve or share it" text="Choose what happens with this challenge.">
            <div role="group" aria-label="Who can see it" className="grid gap-3 xl:grid-cols-3">
              <Choice selected={visibility === 'temporary'} onClick={() => setVisibility('temporary')} title="Solve it once" text="Nothing is saved. It is gone when you close the tab." />
              <Choice selected={visibility === 'private'} onClick={() => setVisibility('private')} title="Keep it private" text="Saved for you and the people you invite." />
              <Choice selected={isPublic} onClick={() => setVisibility('public')} title="Share with everyone" text="Listed in the library for all members." />
            </div>

            {visibility !== 'temporary' && (
              <>
                <p className="mt-8 text-secondary">
                  {isPublic
                    ? 'Everyone sees this title, topic and summary. The answer stays hidden from solvers.'
                    : 'We fill in the title and topic from your challenge. Change them if you want.'}
                </p>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>Title</span>
                    <input className={fieldClass} required={isPublic} minLength={isPublic ? 3 : undefined} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Reject expired login tokens" />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Topic</span>
                    <input className={fieldClass} required={isPublic} maxLength={80} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="For example: Authentication" />
                  </label>
                  {isPublic && (
                    <label className="block sm:col-span-2">
                      <span className={labelClass}>Short summary</span>
                      <textarea className={`${fieldClass} min-h-24`} required minLength={10} maxLength={500} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What will people practice?" />
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowOptionalReflections(!showOptionalReflections)}
                  aria-expanded={showOptionalReflections}
                  className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium underline-offset-4 hover:underline"
                >
                  <ChevronDown size={18} className={showOptionalReflections ? 'rotate-180' : ''} aria-hidden="true" />
                  {showOptionalReflections ? 'Hide extra notes' : 'Add extra notes (optional)'}
                </button>

                {showOptionalReflections && (
                  <div className="mt-3 grid gap-5 sm:grid-cols-2">
                    <label className="block">
                      <span className={labelClass}>Why does this problem matter?</span>
                      <textarea className={`${fieldClass} min-h-24`} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What real situation is it from?" />
                    </label>
                    <label className="block">
                      <span className={labelClass}>What should people learn?</span>
                      <textarea className={`${fieldClass} min-h-24`} maxLength={500} value={learningGoal} onChange={(e) => setLearningGoal(e.target.value)} placeholder="The main skill to practice" />
                    </label>
                    {isPublic && (
                      <>
                        <label className="block sm:col-span-2">
                          <span className={labelClass}>Explanation, shown after solving</span>
                          <textarea className={`${fieldClass} min-h-24`} maxLength={8000} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Why is this the right solution?" />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className={labelClass}>Links, one on each line</span>
                          <textarea className={`${fieldClass} min-h-20 font-mono`} value={sourcesText} onChange={(e) => setSourcesText(e.target.value)} placeholder="Name | https://example.com" />
                        </label>
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="submit" disabled={saving || !validation?.valid} className={primaryButton}>
                {visibility === 'temporary' ? <ArrowRight size={20} aria-hidden="true" /> : <Save size={20} aria-hidden="true" />}
                {saving ? 'Saving…' : visibility === 'temporary' ? 'Open in editor' : isPublic ? 'Publish to the library' : 'Save as private'}
              </button>
              {!validation?.valid && <p className="text-secondary">Finish step 2 to turn this on.</p>}
            </div>

            {error && (
              <p className="mt-6 border-l-4 border-[#ee4b10] pl-4" role="alert">
                {error}{' '}
                {error.toLowerCase().includes('sign in') && (
                  <Link href="/login?next=/challenges/create" className="underline">Sign in</Link>
                )}
              </p>
            )}
            {saved && <p className="mt-6 text-status-pass" role="status">Challenge saved.</p>}
          </Step>
        </form>
      </main>

      <ConfirmDialog
        isOpen={replaceOpen}
        title="Replace your current challenge?"
        description="Step 2 already has text in it. If the new challenge is ready to use, it takes its place. To keep the current one, save it in Step 3 first."
        confirmLabel="Build a new one"
        cancelLabel="Keep current"
        destructive={false}
        onCancel={() => setReplaceOpen(false)}
        onConfirm={() => void handleGenerateWithAi(true)}
      />

      <PromptCopiedDialog
        isOpen={copiedDialogOpen}
        onClose={() => setCopiedDialogOpen(false)}
        onContinue={() => scrollAndFocus('paste-challenge', 'paste-challenge-textarea')}
        continueLabel="Go to Step 2: Paste reply"
        mode={mode}
        onSwitchToAi={handleChooseAiMethod}
      />
    </div>
  );
}
