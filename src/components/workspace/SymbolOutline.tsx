'use client';

import { useMemo } from 'react';
import { Code2, Hash, Lock } from 'lucide-react';
import { ChallengeFile } from '@/lib/types/challenge';

interface SymbolItem {
  name: string;
  kind: 'function' | 'class' | 'type' | 'variable';
  lineNumber: number;
}

interface FileSymbolGroup {
  path: string;
  fileName: string;
  isEditable: boolean;
  symbols: SymbolItem[];
}

interface SymbolOutlineProps {
  files?: ChallengeFile[];
  activeFilePath?: string;
  content?: string;
  filePath?: string;
  onSelectSymbol?: (lineNumber: number, filePath?: string) => void;
  onSelectFile?: (filePath: string) => void;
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
  files,
  activeFilePath,
  content = '',
  filePath = '',
  onSelectSymbol,
  onSelectFile,
}: SymbolOutlineProps) {
  const groups = useMemo<FileSymbolGroup[]>(() => {
    const sourceFiles: ChallengeFile[] =
      files && files.length > 0
        ? files.filter((f) => !f.isAnswerFile)
        : filePath || content
        ? [{ path: filePath, content, startContent: content, isEditable: true }]
        : [];

    return sourceFiles.map((file) => ({
      path: file.path,
      fileName: file.path ? file.path.split('/').pop() || file.path : '',
      isEditable: file.isEditable,
      symbols: extractOutlineSymbols(file.content),
    }));
  }, [files, filePath, content]);

  const totalSymbols = useMemo(
    () => groups.reduce((sum, group) => sum + group.symbols.length, 0),
    [groups]
  );

  const currentPath = activeFilePath ?? filePath;
  const activeGroup = groups.find((g) => g.path === currentPath) ?? groups[0];
  const isMultiFile = groups.length > 1;

  return (
    <div className="flex-1 flex flex-col min-h-0 pt-3 mt-3 border-t border-white/8" aria-label="Symbol outline">
      <div className="shrink-0 px-2 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400 flex items-center justify-between gap-2">
        <span>Outline ({totalSymbols})</span>
        {!isMultiFile && activeGroup?.fileName && (
          <span className="font-mono text-[10px] text-zinc-300 truncate max-w-[110px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
            {activeGroup.fileName}
          </span>
        )}
      </div>

      {totalSymbols === 0 && !isMultiFile ? (
        <div className="px-2 py-2 text-xs text-zinc-400 italic font-mono text-[11px]">No symbols detected</div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0 mt-1">
          {groups.map((group) => {
            const isActiveFile = group.path === currentPath;
            return (
              <div key={group.path} className="space-y-0.5">
                {isMultiFile && (
                  <button
                    type="button"
                    onClick={() => onSelectFile?.(group.path)}
                    title={
                      group.isEditable
                        ? `Open ${group.path}`
                        : `Open ${group.path} (read-only)`
                    }
                    className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#88BDA4] ${
                      isActiveFile
                        ? 'text-zinc-100 bg-white/8'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{group.path}</span>
                    {!group.isEditable && (
                      <Lock className="w-2.5 h-2.5 text-zinc-400 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                )}

                {group.symbols.length === 0 ? (
                  isMultiFile && (
                    <div className="px-2.5 py-1 text-[11px] font-mono text-zinc-500 italic">
                      No symbols
                    </div>
                  )
                ) : (
                  group.symbols.map((sym, idx) => (
                    <button
                      key={`${group.path}-${sym.name}-${idx}`}
                      type="button"
                      onClick={() => onSelectSymbol?.(sym.lineNumber, group.path)}
                      title={`Open ${group.path} at line ${sym.lineNumber} (${sym.name})`}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#88BDA4] ${
                        isActiveFile
                          ? 'text-zinc-300 hover:text-zinc-100 hover:bg-white/10 active:bg-white/15'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/10 active:bg-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <Code2 className="w-3 h-3 text-[#88BDA4] shrink-0" aria-hidden="true" />
                        <span className="font-mono text-[11px] truncate">{sym.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400 flex items-center gap-0.5 shrink-0">
                        <Hash className="w-2.5 h-2.5 inline" aria-hidden="true" />
                        {sym.lineNumber}
                      </span>
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
