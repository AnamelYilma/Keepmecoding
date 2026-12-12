'use client';

import { useEffect, useState } from 'react';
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
}: Omit<ConfirmDialogProps, 'isOpen'>) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, onCancel]);

  const keywordSatisfied = !confirmKeyword || typed.trim() === confirmKeyword;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#12151e] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-zinc-900 border-rose-500/30 text-rose-400'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <h2 id="confirm-dialog-title" className="text-base font-semibold text-zinc-100">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => !loading && onCancel()}
            disabled={loading}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p id="confirm-dialog-desc" className="text-xs leading-relaxed text-zinc-300">
          {description}
        </p>

        {confirmKeyword && (
          <div className="space-y-1.5">
            <label htmlFor="confirm-keyword-input" className="block text-xs text-zinc-400">
              Type <span className="font-mono font-semibold text-zinc-100">{confirmKeyword}</span> to confirm:
            </label>
            <input
              id="confirm-keyword-input"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={loading}
              autoComplete="off"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-100 focus:border-zinc-500 focus:outline-none"
              placeholder={confirmKeyword}
            />
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-zinc-950 px-3 py-2 text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
          <button
            type="button"
            onClick={() => !loading && onCancel()}
            disabled={loading}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={loading || !keywordSatisfied}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              destructive
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-[#88BDA4] hover:bg-[#9cd1b8] text-zinc-950'
            }`}
          >
            {loading && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Working...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ isOpen, ...props }: ConfirmDialogProps) {
  if (!isOpen) return null;
  return <ConfirmDialogInner {...props} />;
}
