'use client';

import { useMemo, useState } from 'react';
import { Braces, ChevronDown, ChevronRight, Code2, Hash } from 'lucide-react';

interface SymbolItem {
  name: string;
  kind: 'function' | 'class' | 'type' | 'variable';
  lineNumber: number;
}

interface SymbolOutlineProps {
  content?: string;
  filePath?: string;
  isAnswerFile?: boolean;
  onSelectSymbol?: (lineNumber: number, filePath?: string) => void;
  isOpen?: boolean;
  onToggleOpen?: () => void;
}

const SYMBOL_MATCHERS: Array<{ regex: RegExp; kind: SymbolItem['kind'] }> = [
  { regex: /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/, kind: 'function' },
  { regex: /^(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\(/, kind: 'function' },
  { regex: /^(?:async\s+)?def\s+([A-Za-z0-9_]+)\s*\(/, kind: 'function' },
  { regex: /^func\s+(?:\([A-Za-z0-9_* ]+\)\s+)?([A-Za-z0-9_]+)\s*(?:\(|\[)/, kind: 'function' },
  { regex: /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z0-9_]+)\s*(?:\(|<)/, kind: 'function' },
  { regex: /^(?:public\s+|protected\s+)?(?:static\s+)?function\s+([A-Za-z0-9_]+)\s*\(/, kind: 'function' },
  { regex: /^(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z0-9_$]+)/, kind: 'class' },
  { regex: /^class\s+([A-Za-z0-9_]+)/, kind: 'class' },
  { regex: /^(?:final\s+|abstract\s+|readonly\s+)*(?:class|interface|trait|enum)\s+([A-Za-z0-9_]+)/, kind: 'class' },
  { regex: /^(?:export\s+)?(?:interface|type|enum)\s+([A-Za-z0-9_$]+)/, kind: 'type' },
  { regex: /^type\s+([A-Za-z0-9_]+)\b/, kind: 'type' },
  { regex: /^(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|type)\s+([A-Za-z0-9_]+)/, kind: 'type' },
];

export function extractOutlineSymbols(content: string): SymbolItem[] {
  if (!content) return [];
  const lines = content.split('\n');
  const items: SymbolItem[] = [];

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
      return;
    }

    for (const { regex, kind } of SYMBOL_MATCHERS) {
      const match = trimmed.match(regex);
      if (match) {
        items.push({ name: match[1], kind, lineNumber: idx + 1 });
        return;
      }
    }
  });

  return items;
}

export function SymbolOutline({
  content = '',
  filePath = '',
  isAnswerFile = false,
  onSelectSymbol,
  isOpen: controlledOpen,
  onToggleOpen,
}: SymbolOutlineProps) {
  const [internalOpen, setInternalOpen] = useState(true);
  const isOpen = controlledOpen ?? internalOpen;

  const handleToggle = () => {
    if (onToggleOpen) onToggleOpen();
    else setInternalOpen((prev) => !prev);
  };

  const symbols = useMemo<SymbolItem[]>(
    () => (isAnswerFile ? [] : extractOutlineSymbols(content)),
    [content, isAnswerFile]
  );

  const fileName = filePath ? filePath.split('/').pop() || filePath : '';

  return (
    <section
      className={`${isOpen ? 'flex-1 min-h-0' : 'shrink-0'} flex flex-col bg-surface border border-border-subtle rounded-xl overflow-hidden `}
      aria-label="Symbol outline"
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls="symbol-outline-content"
        title={filePath ? `Toggle outline for ${filePath}` : 'Toggle outline'}
        className={`w-full shrink-0 bg-canvas hover:bg-surface-hover ${
          isOpen ? 'border-b border-border-subtle' : ''
        } px-3 py-2 text-xs font-mono font-semibold text-foreground hover:underline flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary`}
      >
        <span className="inline-flex items-center gap-1 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
          )}
          <Braces className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
          <span className="truncate">Outline ({symbols.length})</span>
        </span>
        {fileName && (
          <span
            title={filePath}
            className="hidden 2xl:block font-mono font-normal text-xs text-secondary truncate max-w-[96px] normal-case tracking-normal shrink-0"
          >
            {fileName}
          </span>
        )}
      </button>

      {isOpen && (
        <div id="symbol-outline-content" className="p-2 flex-1 flex flex-col min-h-0">
          {symbols.length === 0 ? (
            <div className="px-2 py-2 font-mono text-xs text-secondary italic">
              {isAnswerFile ? 'No code symbols in this file' : 'No symbols detected'}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-0.5 min-h-0">
              {symbols.map((sym, idx) => (
                <button
                  key={`${filePath}-${sym.name}-${idx}`}
                  type="button"
                  onClick={() => onSelectSymbol?.(sym.lineNumber, filePath)}
                  title={`Jump to line ${sym.lineNumber} (${sym.name})`}
                  className="w-full flex items-center justify-between px-2 py-2 rounded-lg text-xs text-foreground hover:underline hover:bg-surface-hover active:bg-surface-elevated transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary"
                >
                  <div className="flex items-center gap-1 truncate">
                    <Code2 className="w-3 h-3 text-brand-primary shrink-0" aria-hidden="true" />
                    <span className="font-mono text-xs truncate">{sym.name}</span>
                  </div>
                  <span className="text-xs font-mono text-secondary flex items-center gap-0.5 shrink-0 tabular-nums">
                    <Hash className="w-2.5 h-2.5 inline" aria-hidden="true" />
                    {sym.lineNumber}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
