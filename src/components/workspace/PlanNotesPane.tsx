'use client';

import { FileText, CornerDownLeft } from 'lucide-react';

interface PlanNotesPaneProps {
  value: string;
  onChange: (value: string) => void;
  onInsertAsComments?: () => void;
  canInsertComments: boolean;
}

export function PlanNotesPane({
  value,
  onChange,
  onInsertAsComments,
  canInsertComments,
}: PlanNotesPaneProps) {
  const hasNotes = value.trim().length > 0;

  return (
    <section
      aria-label="Plan and notes"
      className="flex flex-col flex-1 min-h-0 bg-[#12151e] border border-white/12 rounded-xl overflow-hidden shadow-lg"
    >
      <div className="shrink-0 bg-[#090A0F] border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText className="w-3.5 h-3.5 text-[#88BDA4] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-200 truncate">
            Plan &amp; Notes
          </span>
        </div>

        {hasNotes && onInsertAsComments ? (
          <button
            type="button"
            onClick={onInsertAsComments}
            disabled={!canInsertComments}
            title={
              canInsertComments
                ? 'Insert plan steps as comments at the top of the active file'
                : 'Select an editable file to insert plan comments'
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#181d2a] hover:bg-[#202738] border border-white/10 text-[10px] font-mono text-[#88BDA4] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <CornerDownLeft className="w-2.5 h-2.5" aria-hidden="true" />
            <span>To Code</span>
          </button>
        ) : (
          <span className="text-[10px] font-mono text-zinc-400">
            Plan first
          </span>
        )}
      </div>

      <div className="p-2 flex-1 flex flex-col min-h-0">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Plan steps and companion file notes"
          placeholder={'1. Check edge inputs first\n2. Note types/helpers from files\n3. Outline core logic'}
          spellCheck={false}
          className="flex-1 w-full resize-none rounded-lg bg-[#090A0F] border border-white/10 focus:border-[#88BDA4]/60 p-2.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
        />
      </div>
    </section>
  );
}
