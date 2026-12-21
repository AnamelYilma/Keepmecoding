'use client';

import { useState } from 'react';
import { AlertCircle, Copy, Check } from 'lucide-react';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';

interface ValidationFeedbackProps {
  errors: string[];
  fixPrompt?: string;
}

export function ValidationFeedback({ errors, fixPrompt }: ValidationFeedbackProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  if (!errors || errors.length === 0) return null;

  const handleCopy = async () => {
    if (!fixPrompt) return;
    if (!(await copyText(fixPrompt))) {
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-4 rounded-xl bg-canvas border border-border-subtle text-xs space-y-3 shadow-inner" role="alert" aria-live="polite">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-status-fail font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Validation Issues ({errors.length})</span>
        </div>
        {fixPrompt && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-surface hover:bg-surface-hover text-foreground border border-border-subtle transition-colors text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? 'Copied Fix Prompt' : 'Copy Fix Prompt'}</span>
          </button>
        )}
      </div>

      <ul className="space-y-1 text-foreground list-disc list-inside">
        {errors.map((error, idx) => (
          <li key={idx} className="leading-relaxed font-mono text-xs">
            {error}
          </li>
        ))}
      </ul>

      {fixPrompt && copyFailed && (
        <ManualCopyFallback label="Fix prompt" text={fixPrompt} onClose={() => setCopyFailed(false)} />
      )}

      {fixPrompt && (
        <p className="text-xs text-secondary">
          Tip: Click &quot;Copy Fix Prompt&quot; above and send it to your AI to quickly repair these tags.
        </p>
      )}
    </div>
  );
}
