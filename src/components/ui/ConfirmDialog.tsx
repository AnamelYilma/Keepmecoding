'use client';

import { useLayoutEffect, useState, useRef } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  error?: string;
  /** When provided, user must type this exact phrase before confirming. */
  confirmKeyword?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
  /** A second way to say yes, shown before the main button. */
  alternative?: { label: string; onConfirm: () => void | Promise<void> };
}

function ConfirmDialogInner({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  error = '',
  confirmKeyword,
  onCancel,
  onConfirm,
  alternative,
}: Omit<ConfirmDialogProps, 'isOpen'>) {
  const [typed, setTyped] = useState('');

  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const keywordSatisfied = !confirmKeyword || typed.trim() === confirmKeyword;

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="m-auto w-full max-w-md rounded-2xl bg-surface text-foreground backdrop:bg-canvas/80"
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel();
      }}
    >
      <div
        className="rounded-2xl border border-border-subtle p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-surface border-border-subtle text-status-fail'
                  : 'bg-surface border-control text-foreground'
              }`}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <h2 id="confirm-dialog-title" className="text-base font-semibold text-foreground">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => !loading && onCancel()}
            disabled={loading}
            className="p-1 rounded-lg text-secondary hover:text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p id="confirm-dialog-desc" className="text-xs leading-relaxed text-foreground">
          {description}
        </p>

        {confirmKeyword && (
          <div className="space-y-1">
            <label htmlFor="confirm-keyword-input" className="block text-xs text-secondary">
              Type <span className="font-mono font-semibold text-foreground">{confirmKeyword}</span> to confirm:
            </label>
            <input
              id="confirm-keyword-input"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={loading}
              autoComplete="off"
              className="w-full rounded-lg border border-control bg-canvas px-3 py-2 text-base font-mono text-foreground focus:border-brand-primary"
              placeholder={confirmKeyword}
            />
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-xs text-status-fail" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={() => !loading && onCancel()}
            disabled={loading}
            className="rounded-lg border border-control bg-surface px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-hover hover:text-foreground disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          {alternative && (
            <button
              type="button"
              onClick={() => void alternative.onConfirm()}
              disabled={loading || !keywordSatisfied}
              className="rounded-lg border border-status-fail bg-surface-elevated px-4 py-2 text-xs font-semibold text-status-fail hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {alternative.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={loading || !keywordSatisfied}
            className={`inline-flex items-center gap-1 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              destructive
                ? 'bg-surface-elevated hover:bg-surface-hover border border-status-fail text-status-fail'
                : 'bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground'
            }`}
          >
            {loading && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Working...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ isOpen, ...props }: ConfirmDialogProps) {
  if (!isOpen) return null;
  return <ConfirmDialogInner {...props} />;
}
