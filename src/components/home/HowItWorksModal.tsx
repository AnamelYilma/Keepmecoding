'use client';

import { useLayoutEffect, useRef } from 'react';
import { X, ArrowRight } from 'lucide-react';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartPractice: () => void;
}

const STEPS = [
  {
    title: 'Copy a prompt',
    body: 'Pick a track, a level from 1 to 12, a challenge type and a language. Copy the prompt and send it in any AI chat you use.',
  },
  {
    title: 'Paste the reply and solve it',
    body: 'Paste the whole AI reply, or load a built-in sample. Read the task, then write the solution yourself in the editor.',
  },
  {
    title: 'Check your work',
    body: 'Run the tests in the editor, then submit. The judge runs on the server and explains which checks passed or failed.',
  },
];

export function HowItWorksModal({ isOpen, onClose, onStartPractice }: HowItWorksModalProps) {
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
      aria-labelledby="how-it-works-title"
      onCancel={onClose}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border border-border-subtle bg-surface text-foreground backdrop:bg-canvas/80"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <h2 id="how-it-works-title" className="text-base font-semibold text-foreground">
            How Keep Me Coding works
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-surface-elevated hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="mt-0.5 font-mono text-sm text-secondary" aria-hidden="true">
                {index + 1}.
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">You need to be signed in to practice.</p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartPractice();
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <span>Start with step 1</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
