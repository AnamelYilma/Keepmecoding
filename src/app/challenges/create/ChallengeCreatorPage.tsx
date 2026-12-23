'use client';

import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { ArrowLeft, Check, Copy, Save, ChevronDown, ArrowRight } from 'lucide-react';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';
import { generateChallengeAuthorPrompt, LEVEL_DEPTHS } from '@/lib/prompts/master-prompt';
import AppNav from '@/components/navigation/AppNav';
import { CustomSelect, SelectOption } from '@/components/ui/CustomSelect';

const fieldClass = 'w-full min-h-11 border border-control bg-canvas px-3 py-2 text-base text-foreground outline-none placeholder:text-secondary focus-visible:ring-2 focus-visible:ring-brand-primary';
const labelClass = 'mb-2 block font-medium';
const primaryButton =
  'inline-flex min-h-14 cursor-pointer items-center gap-3 bg-brand-primary px-7 text-lg font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-40';

// The tagged blocks every challenge needs, in plain words.
const REPLY_PARTS = [
  { label: 'Details', tag: /---\s*METADATA/i },
  { label: 'Task', tag: /---\s*TASK/i },
  { label: 'Files', tag: /---\s*(ANSWER_)?FILE/i },
  { label: 'Tests', tag: /---\s*TEST/i },
  { label: 'Answer', tag: /---\s*REFERENCE/i },
];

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

  const steps = [
    { id: 'get-prompt', title: 'Copy a prompt', hint: 'We write it for you', done: promptCopied || Boolean(rawText.trim()) },
    { id: 'paste-challenge', title: 'Paste the reply', hint: 'From any AI chat', done: Boolean(validation?.valid) },
    { id: 'use-challenge', title: 'Solve or share it', hint: 'You choose who sees it', done: saved },
  ];
  const fileCount = validation?.challenge?.files.filter((file) => !file.isAnswerFile).length ?? 0;
  const isPublic = visibility === 'public';

  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col bg-canvas font-sans text-foreground">
      <AppNav />
      <main className="flex-1">
        <header className="kmc-mint">
          <div className="mx-auto max-w-[1600px] px-4 pb-8 pt-4 sm:px-6 lg:px-12 lg:pb-12">
            <Link href="/challenges" className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
              <ArrowLeft size={18} aria-hidden="true" /> All challenges
            </Link>
            <h1 className="mt-4">Create a challenge</h1>
            <p className="mt-3 max-w-[54ch] text-lg">
              An AI writes the challenge. You bring it here and solve it.{' '}
              <Link href="/mcp" className="font-semibold underline underline-offset-4 hover:decoration-2">
                Or connect an agent with MCP.
              </Link>
            </p>
            <nav aria-label="Steps" className="relative mt-8">
              {/* Small and soft, sitting on the line of the last step. */}
              <Image src="/images/seated-thinker.webp" alt="" width={1005} height={1084} sizes="180px" priority className="pointer-events-none absolute -top-[11.5rem] right-0 h-[11.75rem] w-auto opacity-60 grayscale max-md:hidden" />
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

        <Step id="get-prompt" number={1} title="Copy a prompt" text="Choose what you want to practice. Then send the prompt to ChatGPT, Claude, Gemini or any other AI chat.">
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
              {promptCopied ? 'Copied' : 'Copy prompt'}
            </button>
            <p role="status" aria-live="polite" className="text-secondary">
              {promptCopied ? 'Now send it in your AI chat and copy the whole reply.' : ''}
            </p>
          </div>
          {manualCopyText && (
            <div className="mt-4">
              <ManualCopyFallback label="Challenge prompt" text={manualCopyText} onClose={() => setManualCopyText(null)} />
            </div>
          )}
        </Step>

        <form onSubmit={saveChallenge}>
          <Step id="paste-challenge" number={2} title="Paste the reply" text="Copy everything the AI answered and paste it here. You do not need to change it." light>
            <label className="block">
              <span className="sr-only">Reply from your AI</span>
              <textarea
                className="min-h-72 w-full border-2 border-[#09090b] bg-white p-4 font-mono text-sm leading-6 text-[#09090b] outline-none placeholder:text-[#52525b] focus-visible:outline-4 focus-visible:outline-offset-0 focus-visible:outline-[#88bda4]"
                required
                value={rawText}
                onChange={(event) => handleRawTextChange(event.target.value)}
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
    </div>
  );
}
