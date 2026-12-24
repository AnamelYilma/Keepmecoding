'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { FREE_DAILY_CHECKS, USER_AI_KEY_HEADER, isAiKeyFormat } from '@/lib/ai-key';
import { isAiKeyRemembered, loadAiKey, removeAiKey, saveAiKey } from '@/lib/storage/ai-key';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { withQueryParam } from '@/lib/utils';

const SOURCE_URL = 'https://github.com/AnamelYilma/Keepmecoding/blob/master/src/app/api/judge/route.ts';
const linkClass = 'text-foreground underline underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

export function AiKeySection({
  userId,
  returnTo = null,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
}: {
  userId: string;
  returnTo?: string | null;
  inputClass: string;
  labelClass: string;
  primaryButton: string;
  secondaryButton: string;
}) {
  const router = useRouter();
  // Only the last characters are kept for display; the full key is never shown again.
  const [savedEnding, setSavedEnding] = useState('');
  const [remember, setRemember] = useState(false);
  const [value, setValue] = useState('');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    // Browser storage is not readable during the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSavedEnding(loadAiKey(userId).slice(-4));
    setRemember(isAiKeyRemembered(userId));
  }, [userId]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (testing) return;
    const key = value.trim();
    setError('');
    setMessage('');
    if (!isAiKeyFormat(key)) {
      setError('This does not look like a Gemini key. Copy the whole key and try again.');
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/ai-key', { method: 'POST', headers: { [USER_AI_KEY_HEADER]: key } });
      if (!res.ok) throw new Error(responseErrorMessage(await readJsonSafely(res), res.status, 'Could not test this key.'));
      if (!saveAiKey(userId, key, remember)) throw new Error('This browser blocked saving the key. Allow site storage and try again.');
      setSavedEnding(key.slice(-4));
      setValue('');
      if (returnTo) {
        const destination = withQueryParam(returnTo, 'keySaved', '1');
        setMessage('Your key works. Taking you back to create your challenge.');
        router.push(destination);
      } else {
        setMessage('Your key works. Your next check will use it.');
      }
    } catch (cause) {
      setError(humanizeClientError(cause, 'Could not test this key. Please try again.'));
    } finally {
      setTesting(false);
    }
  }

  function handleRemove() {
    removeAiKey(userId);
    setSavedEnding('');
    setRemember(false);
    setError('');
    setMessage('Key removed from this browser.');
  }

  return (
    <section id="ai-key" className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5" aria-labelledby="ai-key-heading">
      {returnTo && (
        <div className="space-y-2 border-l-4 border-brand-primary bg-canvas p-4">
          <p className="text-sm font-semibold text-foreground">
            One quick step to build challenges with AI
          </p>
          <p className="text-sm leading-relaxed text-secondary">
            Paste your Google AI Studio Gemini key below and click Test and save key. Once it works, we will take you right back to finish your challenge.
          </p>
          <Link
            href={returnTo}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground underline underline-offset-4 hover:decoration-2"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{returnTo.startsWith('/challenges/create') ? 'Back to Create Challenge' : 'Go back'}</span>
          </Link>
        </div>
      )}
      <h2 id="ai-key-heading" className="text-lg font-semibold">Your own Gemini key</h2>
      <p className="text-base leading-relaxed text-secondary">
        You get {FREE_DAILY_CHECKS} free AI checks a day. Add your own key and that daily limit no longer applies. Google&apos;s limits for
        your key still do. You can{' '}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className={linkClass}>
          create a key in Google AI Studio
        </a>
        .
      </p>

      {savedEnding && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-control bg-canvas p-3">
          <p className="text-base">
            Using your key ending in <span className="font-mono">{savedEnding}</span>
          </p>
          <button type="button" onClick={handleRemove} className={secondaryButton}>Remove key</button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4" noValidate>
        <div>
          <label htmlFor="ai-key-input" className={labelClass}>{savedEnding ? 'Replace key' : 'Gemini API key'}</label>
          <input
            id="ai-key-input"
            type="password"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError('');
              setMessage('');
            }}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'ai-key-error' : undefined}
            className={`${inputClass} font-mono`}
          />
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="size-5 shrink-0 accent-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          />
          <span>Remember this key on this device</span>
        </label>
        {error && (
          <p id="ai-key-error" role="alert" className="flex items-start gap-2 text-sm text-status-fail">
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {message && (
          <p role="status" className="flex items-center gap-2 text-sm text-status-pass">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{message}</span>
          </p>
        )}
        <button type="submit" disabled={testing || !value.trim()} className={primaryButton}>
          {testing && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          <span>{testing ? 'Testing…' : 'Test and save key'}</span>
        </button>
      </form>

      <div>
        <h3 className="text-base font-semibold">How your key is used</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-secondary">
          <li>It is kept only in this browser, not in our database. It is removed when you close this tab, unless you choose to remember it.</li>
          <li>A remembered key is stored as plain text on this device. Do not remember a key on a shared computer.</li>
          <li>It passes through our server to Google when you test it, check your code, or build a challenge with AI. The server does not save or log it.</li>
          <li>It is used only for your own checks and challenges, never for ours or for other users.</li>
          <li>Signing out removes it from this browser.</li>
          <li>
            The code is open.{' '}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={linkClass}>Read how the server handles your key</a>.
          </li>
        </ul>
      </div>
    </section>
  );
}
