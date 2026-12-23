'use client';

import { useEffect } from 'react';
import { X, ExternalLink, ArrowRight } from 'lucide-react';

interface ExternalAIGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToPaste: () => void;
}

const AI_PROVIDERS = [
  {
    name: 'Claude',
    company: 'Anthropic',
    url: 'https://claude.ai',
    desc: 'Highest adherence to multi-file tags, contracts, and realistic bug scenarios.',
  },
  {
    name: 'ChatGPT',
    company: 'OpenAI',
    url: 'https://chatgpt.com',
    desc: 'Strong algorithmic edge cases and structured unit test suites.',
  },
  {
    name: 'Gemini',
    company: 'Google',
    url: 'https://gemini.google.com',
    desc: 'Fast generation times and high compliance with typed code templates.',
  },
];

export function ExternalAIGuideModal({
  isOpen,
  onClose,
  onGoToPaste,
}: ExternalAIGuideModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-canvas/80 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-guide-title"
        className="relative w-full max-w-xl bg-surface border border-border-subtle rounded-2xl p-6 sm:p-7 space-y-5 z-10 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-canvas border border-border-subtle flex items-center justify-center text-brand-primary ">
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="ai-guide-title" className="text-sm font-semibold text-foreground">
                Run Prompt in External AI
              </h2>
              <p className="text-xs text-secondary font-mono">
                Step 3 of your deliberate practice loop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-secondary hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Step Instructions */}
        <div className="space-y-3 text-xs leading-relaxed">
          <div className="p-4 rounded-xl bg-canvas border border-border-subtle space-y-2">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <span className="w-5 h-5 rounded-lg bg-brand-primary text-brand-primary-foreground text-xs font-semibold flex items-center justify-center">
                1
              </span>
              <span>Open your favorite conversational model:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {AI_PROVIDERS.map((ai) => (
                <a
                  key={ai.name}
                  href={ai.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg bg-surface hover:bg-surface-hover border border-border-subtle hover:border-control group flex flex-col justify-between"
                >
                  <div>
                    <div className="font-semibold text-foreground text-xs flex items-center justify-between">
                      <span>{ai.name}</span>
                      <ExternalLink className="w-3 h-3 text-secondary group-hover:text-brand-primary transition-colors" />
                    </div>
                    <div className="text-xs text-secondary font-mono">{ai.company}</div>
                  </div>
                  <div className="text-xs text-secondary mt-1 line-clamp-2 leading-normal">
                    {ai.desc}
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-canvas border border-border-subtle space-y-1">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <span className="w-5 h-5 rounded-lg bg-brand-primary text-brand-primary-foreground text-xs font-semibold flex items-center justify-center">
                2
              </span>
              <span>Paste the master prompt &amp; hit send:</span>
            </div>
            <p className="text-secondary text-xs pl-7">
              The AI will generate a strict specification block containing <code className="text-brand-primary font-mono">---METADATA---</code>, <code className="text-brand-primary font-mono">---TASK---</code>, and editable files.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-canvas border border-border-subtle space-y-1">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <span className="w-5 h-5 rounded-lg bg-brand-primary text-brand-primary-foreground text-xs font-semibold flex items-center justify-center">
                3
              </span>
              <span>Copy the entire response and paste it into Keep Me Coding:</span>
            </div>
            <p className="text-secondary text-xs pl-7">
              Switch to Step 4 (&quot;Paste Block&quot;) to validate the challenge and launch your isolated 3-column workspace.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex items-center justify-between border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-secondary hover:text-foreground transition-colors cursor-pointer"
          >
            Close
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToPaste();
            }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span>Proceed to Step 4: Paste Block</span>
            <ArrowRight className="w-3.5 h-3.5 text-brand-primary-foreground" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
