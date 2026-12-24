'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ExternalLink, X } from 'lucide-react';

export const EXTERNAL_AI_CHATS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new' },
] as const;

interface PromptCopiedDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onContinue?: () => void;
  continueLabel?: string;
  mode?: 'idea' | 'suggest';
  onSwitchToAi?: () => void;
}

export function PromptCopiedDialog({
  isOpen,
  onClose,
  onContinue,
  continueLabel = 'Go to Step 2: Paste reply',
  mode = 'suggest',
  onSwitchToAi,
}: PromptCopiedDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="prompt-copied-title"
      aria-describedby="prompt-copied-desc"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto border-2 border-brand-primary bg-surface text-foreground backdrop:bg-canvas/85"
    >
      <div className="space-y-5 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-8 shrink-0 place-items-center bg-brand-primary text-brand-primary-foreground"
            >
              <Check size={18} />
            </span>
            <div>
              <h2 id="prompt-copied-title" className="text-lg font-semibold text-foreground">
                Prompt copied. Now open an AI chat.
              </h2>
              <p id="prompt-copied-desc" className="mt-1 text-sm text-secondary">
                Follow these 3 quick steps to get your challenge and bring it back here.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-m-2 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center text-secondary hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <ol className="space-y-4 text-sm leading-relaxed text-foreground">
          <li className="space-y-2.5">
            <p className="font-semibold">
              1. Open ChatGPT, Gemini, or Claude (opens in a new tab)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {EXTERNAL_AI_CHATS.map((ai) => (
                <a
                  key={ai.id}
                  href={ai.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 border border-control bg-canvas px-3 text-sm font-semibold text-foreground hover:border-brand-primary hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <span>{ai.name}</span>
                  <ExternalLink size={14} className="text-secondary" aria-hidden="true" />
                </a>
              ))}
            </div>
          </li>

          <li>
            <p className="font-semibold">2. Paste the prompt and send it</p>
            <p className="mt-1 text-secondary">
              {mode === 'idea'
                ? 'When the AI asks, tell it what bug, feature, or topic you want to practice.'
                : 'The prompt already has your choices, so you do not need to write anything else.'}
            </p>
          </li>

          <li>
            <p className="font-semibold">3. Copy the whole reply and bring it back here</p>
            <p className="mt-1 text-secondary">
              Keep every block from{' '}
              <code className="font-mono text-brand-primary">---METADATA---</code> to{' '}
              <code className="font-mono text-brand-primary">---REFERENCE---</code>, then paste it into the box on this page.
            </p>
          </li>
        </ol>

        <p className="border-t border-border-subtle pt-4 text-sm text-secondary">
          Want to skip copying and pasting?{' '}
          {onSwitchToAi ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToAi();
              }}
              className="cursor-pointer font-semibold text-foreground underline underline-offset-4 hover:decoration-2"
            >
              Build here with AI
            </button>
          ) : (
            <Link
              href="/challenges/create?method=ai"
              onClick={onClose}
              className="font-semibold text-foreground underline underline-offset-4 hover:decoration-2"
            >
              Build here with AI
            </Link>
          )}
          {' or '}
          <Link
            href="/mcp"
            onClick={onClose}
            className="font-semibold text-foreground underline underline-offset-4 hover:decoration-2"
          >
            connect an agent with MCP
          </Link>
          .
        </p>

        <div className="flex flex-col-reverse gap-2 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center border border-control px-4 text-sm font-medium text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Stay here
          </button>
          {onContinue && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onContinue();
              }}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span>{continueLabel}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
