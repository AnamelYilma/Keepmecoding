'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { ArrowLeft, Check, Copy, Save, ChevronDown, Clock, Lock, Globe, ArrowRight } from 'lucide-react';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';
import { generateChallengeAuthorPrompt, LEVEL_DEPTHS } from '@/lib/prompts/master-prompt';
import AppNav from '@/components/navigation/AppNav';
import { CustomSelect, SelectOption } from '@/components/ui/CustomSelect';

const fieldClass = 'w-full rounded-lg border border-control bg-canvas px-3 py-2 text-sm text-foreground outline-none placeholder:text-secondary focus-visible:ring-2 focus-visible:ring-brand-primary transition-colors';
const labelClass = 'mb-1 block text-xs font-medium text-foreground';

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

export default function ChallengeCreatorPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'idea' | 'suggest'>('suggest');
  const [domain, setDomain] = useState('Auth, JWT & Sessions');
  const [customDomain, setCustomDomain] = useState('');
  const effectiveDomain = domain === 'Other' ? customDomain.trim() : domain;
  const [challengeType, setChallengeType] = useState('Fix Bug');
  const [customType, setCustomType] = useState('');
  const effectiveType = challengeType === 'Other' ? customType.trim() : challengeType;
  const [language, setLanguage] = useState('TypeScript');
  const [level, setLevel] = useState(3);
  const [promptCopied, setPromptCopied] = useState(false);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);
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

  const validation = useMemo(() => rawText.trim() ? validateRawChallenge(rawText) : null, [rawText]);
  const prompt = useMemo(
    () =>
      mode === 'idea'
        ? generateChallengeAuthorPrompt({ mode, language, level })
        : generateChallengeAuthorPrompt({ mode, language, level, domain: effectiveDomain, challengeType: effectiveType }),
    [mode, language, level, effectiveDomain, effectiveType]
  );

  // Prefill empty Title, Topic and Summary when a pasted challenge becomes valid. Runs in the change handler, not an effect.
  function handleRawTextChange(nextText: string) {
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

    if (!title) {
      const extractedTitle = meta.title || taskFirstLine;
      if (extractedTitle) setTitle(extractedTitle.slice(0, 100));
    }
    if (!topic) {
      const extractedTopic = meta.topic || (mode === 'suggest' ? effectiveDomain : '') || (meta.editableLanguage && meta.type ? `${meta.editableLanguage} ${meta.type}` : '');
      if (extractedTopic) setTopic(extractedTopic.slice(0, 80));
    }
    if (!summary) {
      const extractedSummary = meta.summary || `Practice ${meta.type || 'web engineering'} in ${meta.editableLanguage || language} with production tests.`;
      if (extractedSummary) setSummary(extractedSummary.slice(0, 300));
    }
  }

  async function copyPrompt() {
    if (await copyText(prompt)) {
      setManualCopyText(null);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2500);
    } else {
      setPromptCopied(false);
      setManualCopyText(prompt);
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
      setError('Paste a valid tagged challenge first before proceeding.');
      return;
    }

    if (visibility === 'temporary') {
      // Instant deliberate practice directly in studio workspace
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

  return (
    <div className="min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav />
      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <Link href="/challenges" className="inline-flex min-h-11 items-center gap-2 text-sm text-foreground hover:text-foreground">
            <ArrowLeft size={15} aria-hidden="true" /> Challenge Library
          </Link>
          <header className="mt-5 border-b border-border-subtle pb-6">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Create a challenge</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground">
              Use an AI to write a challenge, paste it here, then practice it once, save it, or publish it.
            </p>
            <a href="#paste-challenge" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-foreground underline underline-offset-4 hover:text-foreground">
              Already have a challenge? Skip to step 2
            </a>
          </header>

          {/* Section 1: Prompt Generator */}
          <section className="mt-6 rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-foreground">1. Get a prompt for your AI</h2>
                <p className="mt-1 text-sm text-foreground">
                  Pick your options, copy the prompt, and send it in any AI chat.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {/* Custom Segmented Pill Toggle for Generation Mode */}
              <div>
                <span className={labelClass}>Generation mode</span>
                <div className="grid grid-cols-2 p-1 rounded-xl bg-canvas border border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setMode('suggest')}
                    aria-pressed={mode === 'suggest'}
                    className={`min-h-11 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      mode === 'suggest'
                        ? 'bg-brand-primary text-brand-primary-foreground '
                        : 'text-foreground hover:text-foreground'
                    }`}
                  >
                    Suggest a realistic web problem
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('idea')}
                    aria-pressed={mode === 'idea'}
                    className={`min-h-11 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      mode === 'idea'
                        ? 'bg-brand-primary text-brand-primary-foreground '
                        : 'text-foreground hover:text-foreground'
                    }`}
                  >
                    I have a specific bug or topic in mind
                  </button>
                </div>
              </div>

              {/* Grid of Custom Select Dropdowns */}
              <div className="grid gap-4 sm:grid-cols-2">
                {mode === 'suggest' && (
                  <>
                    <div>
                      <span className={labelClass}>Web development domain</span>
                      <CustomSelect
                        value={domain}
                        onChange={setDomain}
                        options={DOMAIN_OPTIONS}
                        aria-label="Web development domain"
                      />
                      {domain === 'Other' && (
                        <input
                          value={customDomain}
                          onChange={(event) => setCustomDomain(event.target.value)}
                          maxLength={40}
                          aria-label="Your domain"
                          placeholder="e.g. Payments & Billing"
                          className="mt-2 w-full rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-secondary focus:border-border-subtle focus:outline-none"
                        />
                      )}
                    </div>

                    <div>
                      <span className={labelClass}>Challenge type</span>
                      <CustomSelect
                        value={challengeType}
                        onChange={setChallengeType}
                        options={CHALLENGE_TYPE_OPTIONS}
                        aria-label="Challenge type"
                      />
                      {challengeType === 'Other' && (
                        <input
                          value={customType}
                          onChange={(event) => setCustomType(event.target.value)}
                          maxLength={40}
                          aria-label="Your challenge type"
                          placeholder="e.g. Performance tuning"
                          className="mt-2 w-full rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-secondary focus:border-border-subtle focus:outline-none"
                        />
                      )}
                    </div>
                  </>
                )}

                <div>
                  <span className={labelClass}>Target language</span>
                  <CustomSelect
                    value={language}
                    onChange={setLanguage}
                    options={LANGUAGE_OPTIONS}
                    aria-label="Target language"
                  />
                </div>

                <div>
                  <span className={labelClass}>Target difficulty level</span>
                  <CustomSelect
                    value={level}
                    onChange={setLevel}
                    options={LEVEL_OPTIONS}
                    aria-label="Target difficulty level"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={mode === 'suggest' && (!effectiveType || !effectiveDomain)}
                  onClick={() => void copyPrompt()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-subtle bg-canvas px-4 text-sm font-semibold text-foreground hover:bg-surface-hover transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {promptCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  {promptCopied ? 'Copy again' : 'Copy prompt'}
                </button>
                <p className="mt-2 text-sm text-foreground" role="status" aria-live="polite">
                  {promptCopied
                    ? 'Prompt copied. Send it in your AI chat, then paste the whole reply in step 2.'
                    : 'The AI should reply with tagged blocks. Paste that whole reply in step 2.'}
                </p>
                {manualCopyText && (
                  <div className="mt-3">
                    <ManualCopyFallback label="Challenge prompt" text={manualCopyText} onClose={() => setManualCopyText(null)} />
                  </div>
                )}
              </div>
            </div>
          </section>

          <form onSubmit={saveChallenge} className="mt-5 space-y-5">
            {/* Section 2: Paste Tagged Challenge (Moved right after prompt) */}
            <section id="paste-challenge" className="scroll-mt-20 rounded-xl border border-border-subtle bg-surface p-5">
              <h2 className="font-semibold text-foreground">2. Paste the challenge</h2>
              <p className="mt-1 text-sm text-foreground">
                Paste the full response containing the tagged blocks: ---METADATA---, ---TASK---, ---FILE---, ---TESTS---, and ---REFERENCE---.
              </p>

              <label className="mt-4 block">
                <span className="sr-only">Challenge text from your AI</span>
                <textarea
                  className={`${fieldClass} min-h-64 font-mono text-xs leading-5`}
                  required
                  value={rawText}
                  onChange={(event) => handleRawTextChange(event.target.value)}
                  placeholder="Paste the complete ---METADATA---, ---TASK---, ---FILE---, ---TESTS---, and ---REFERENCE--- response here."
                />
              </label>

              {validation && (
                <div
                  className={`mt-3 rounded-lg border p-3 text-sm ${
                    validation.valid
                      ? 'border-border-subtle text-status-pass bg-surface'
                      : 'border-border-subtle text-status-warn bg-surface'
                  }`}
                  role="status"
                >
                  {validation.valid ? (
                    (() => {
                      const fileCount = validation.challenge?.files.filter((file) => !file.isAnswerFile).length ?? 0;
                      return `Valid challenge. ${fileCount} ${fileCount === 1 ? 'file' : 'files'} included.`;
                    })()
                  ) : (
                    <>
                      <p className="font-semibold">Fix these before you can continue:</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {validation.errors.slice(0, 5).map((message) => (
                          <li key={message}>{message}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </section>

            {/* Section 3: Practice & Visibility Mode */}
            <section className="rounded-xl border border-border-subtle bg-surface p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border-subtle pb-4">
                <div>
                  <h2 className="font-semibold text-foreground">3. Choose who can see it</h2>
                  <p className="mt-0.5 text-sm text-foreground">
                    {validation?.valid
                      ? 'Pick how long it is kept and who can open it.'
                      : 'Paste a valid challenge in step 2 first. The buttons below stay off until then.'}
                  </p>
                </div>
              </div>

              {/* 3-Tab Segmented Practice Selector */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 rounded-xl bg-canvas border border-border-subtle">
                <button
                  type="button"
                  onClick={() => setVisibility('temporary')}
                  aria-pressed={visibility === 'temporary'}
                  className={`flex flex-col items-start p-3 rounded-lg text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    visibility === 'temporary'
                      ? 'bg-surface-elevated text-foreground border border-border-subtle'
                      : 'border border-transparent text-foreground hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Clock className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                    Practice once
                    {visibility === 'temporary' && <Check className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />}
                  </span>
                  <span className="text-xs text-foreground mt-1">
                    Opens in this browser tab only. Not saved to your account or the library.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  aria-pressed={visibility === 'private'}
                  className={`flex flex-col items-start p-3 rounded-lg text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    visibility === 'private'
                      ? 'bg-surface-elevated text-foreground border border-border-subtle'
                      : 'border border-transparent text-foreground hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Lock className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                    Private
                    {visibility === 'private' && <Check className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />}
                  </span>
                  <span className="text-xs text-foreground mt-1">
                    Saved to your account. Only you and people you invite can open it.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  aria-pressed={visibility === 'public'}
                  className={`flex flex-col items-start p-3 rounded-lg text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    visibility === 'public'
                      ? 'bg-surface-elevated text-foreground border border-border-subtle'
                      : 'border border-transparent text-foreground hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Globe className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                    Public
                    {visibility === 'public' && <Check className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />}
                  </span>
                  <span className="text-xs text-foreground mt-1">
                    Listed in the community library. Anyone with an account can find and solve it.
                  </span>
                </button>
              </div>

              {/* Mode-specific content */}
              {visibility === 'temporary' && (
                <div className="mt-5 rounded-lg border border-border-subtle bg-canvas p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Practice it now</h3>
                      <p className="mt-1 text-sm text-foreground max-w-xl">
                        Opens the editor with this challenge. If you close the tab, it is gone. Save it as private to keep it.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void saveChallenge()}
                      disabled={!validation?.valid}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                    >
                      <ArrowRight size={16} aria-hidden="true" />
                      Open in editor
                    </button>
                  </div>
                </div>
              )}

              {visibility === 'private' && (
                <div className="mt-5 space-y-4">
                  <div className="rounded-lg border border-border-subtle bg-canvas p-4">
                    <p className="text-sm text-foreground">
                      We filled in the title and topic from your challenge. Change them if you want.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <span className={labelClass}>Challenge Title</span>
                        <input
                          className={fieldClass}
                          maxLength={120}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Auto-extracted title..."
                        />
                      </div>
                      <div>
                        <span className={labelClass}>Topic</span>
                        <input
                          className={fieldClass}
                          maxLength={80}
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="Auto-extracted topic..."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Collapsible optional reflections for private */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowOptionalReflections(!showOptionalReflections)}
                      aria-expanded={showOptionalReflections}
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground hover:text-foreground hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded p-1"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          showOptionalReflections ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {showOptionalReflections
                          ? 'Hide optional notes'
                          : 'Add optional notes (why it matters, learning goal)'}
                      </span>
                    </button>

                    {showOptionalReflections && (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 pt-2 ">
                        <div>
                          <span className={labelClass}>Why this problem matters (Optional)</span>
                          <textarea
                            className={`${fieldClass} min-h-20`}
                            maxLength={2000}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="What real situation inspired it?"
                          />
                        </div>
                        <div>
                          <span className={labelClass}>What should solvers learn? (Optional)</span>
                          <textarea
                            className={`${fieldClass} min-h-20`}
                            maxLength={500}
                            value={learningGoal}
                            onChange={(e) => setLearningGoal(e.target.value)}
                            placeholder="The core skill or invariant to practice."
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={saving || !validation?.valid}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                    >
                      <Save size={16} aria-hidden="true" />
                      {saving ? 'Saving…' : 'Save as private'}
                    </button>
                  </div>
                </div>
              )}

              {visibility === 'public' && (
                <div className="mt-5 space-y-4">
                  <div className="rounded-lg border border-border-subtle bg-canvas p-4">
                    <p className="text-sm text-foreground">
                      Everyone with an account will see this title, topic and summary. The reference answer stays hidden from solvers.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <span className={labelClass}>Title *</span>
                        <input
                          className={fieldClass}
                          required
                          minLength={3}
                          maxLength={120}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Reject expired login tokens"
                        />
                      </div>
                      <div>
                        <span className={labelClass}>Topic *</span>
                        <input
                          className={fieldClass}
                          required
                          maxLength={80}
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="e.g. Authentication"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <span className={labelClass}>Short summary *</span>
                        <textarea
                          className={`${fieldClass} min-h-20`}
                          required
                          minLength={10}
                          maxLength={500}
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          placeholder="A concise description that helps solvers understand what they will practice."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Collapsible optional reflections for public */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowOptionalReflections(!showOptionalReflections)}
                      aria-expanded={showOptionalReflections}
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground hover:text-foreground hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded p-1"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          showOptionalReflections ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {showOptionalReflections
                          ? 'Hide optional notes'
                          : 'Add optional notes (why it matters, learning goal, explanation, sources)'}
                      </span>
                    </button>

                    {showOptionalReflections && (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 pt-2 ">
                        <div>
                          <span className={labelClass}>Why this problem matters (Optional)</span>
                          <textarea
                            className={`${fieldClass} min-h-20`}
                            maxLength={2000}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="What real situation inspired it?"
                          />
                        </div>
                        <div>
                          <span className={labelClass}>What should solvers learn? (Optional)</span>
                          <textarea
                            className={`${fieldClass} min-h-20`}
                            maxLength={500}
                            value={learningGoal}
                            onChange={(e) => setLearningGoal(e.target.value)}
                            placeholder="The core skill or invariant to practice."
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <span className={labelClass}>Author explanation shown after solving (Optional)</span>
                          <textarea
                            className={`${fieldClass} min-h-20`}
                            maxLength={8000}
                            value={explanation}
                            onChange={(e) => setExplanation(e.target.value)}
                            placeholder="Explain key architecture decisions and trade-offs."
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <span className={labelClass}>Optional source links, one per line</span>
                          <textarea
                            className={`${fieldClass} min-h-16 font-mono text-xs`}
                            value={sourcesText}
                            onChange={(e) => setSourcesText(e.target.value)}
                            placeholder="Repository files or article URLs. Use Label | https://example.com"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={saving || !validation?.valid}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                    >
                      <Save size={16} aria-hidden="true" />
                      {saving ? 'Publishing…' : 'Publish to the community library'}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </form>

          {error && (
            <p className="mt-4 rounded-lg border border-border-subtle px-4 py-3 text-sm text-status-fail" role="alert">
              {error}{' '}
              {error.toLowerCase().includes('sign in') && (
                <Link href="/login?next=/challenges/create" className="underline">Sign in</Link>
              )}
            </p>
          )}
          {saved && <p className="mt-4 text-sm text-status-pass" role="status">Challenge saved successfully.</p>}
        </div>
      </main>
    </div>
  );
}
