'use client';

import { useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';

interface ManualCopyFallbackProps {
  label: string;
  text: string;
  onClose: () => void;
}

// Shown when automatic copy fails: the text is pre-selected so the user can copy it by hand.
export function ManualCopyFallback({ label, text, onClose }: ManualCopyFallbackProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, [text]);

  return (
    <div className="rounded-xl border border-border-subtle bg-canvas p-4 space-y-2 text-xs">
      <div role="alert" className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-status-warn shrink-0 mt-px" aria-hidden="true" />
        <p className="text-foreground leading-relaxed">
          <span className="font-semibold text-status-warn">Copy failed.</span> Your browser blocked the clipboard. The text is selected below: press Ctrl+C (Cmd+C on Mac), or long-press and choose Copy.
        </p>
      </div>
      <textarea
        ref={textareaRef}
        readOnly
        aria-label={label}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full h-32 resize-y rounded-lg border border-border-subtle bg-surface p-2 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center min-h-11 sm:min-h-8 px-4 rounded-lg border border-border-subtle bg-surface hover:bg-surface-hover text-foreground font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          Done
        </button>
      </div>
    </div>
  );
}
