'use client';

export function StudioFlowPipeline() {
  return (
    <div
      aria-label="Workflow step overview"
      className="rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-secondary "
    >
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-center font-mono text-xs">
        <span className="text-foreground">1. Choose option</span>
        <span className="text-secondary" aria-hidden="true">→</span>
        <span className="text-foreground">2. Copy prompt</span>
        <span className="text-secondary" aria-hidden="true">→</span>
        <span className="text-foreground">3. Give to your AI</span>
        <span className="text-secondary" aria-hidden="true">→</span>
        <span className="text-foreground">4. Paste back</span>
        <span className="text-secondary" aria-hidden="true">→</span>
        <span className="text-brand-primary font-medium">5. Load &amp; practice</span>
      </div>
    </div>
  );
}
