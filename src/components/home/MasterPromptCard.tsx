'use client';

import { useState } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  generateMasterPrompt,
  TRACK_DEFINITIONS,
  CHALLENGE_TYPES,
  SUPPORTED_LANGUAGES,
  LEVEL_DEPTHS,
} from '@/lib/prompts/master-prompt';
import { getHistory } from '@/lib/storage/history';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';
import { PromptCopiedDialog } from '@/components/common/PromptCopiedDialog';

interface MasterPromptCardProps {
  selectedTrack?: number;
  selectedLevel?: number;
  selectedType?: string;
  selectedLanguage?: string;
  onOptionsChange?: (options: { track: number; level: number; type: string; language: string }) => void;
  onCopiedContinue?: () => void;
}

const CATEGORIES = ['All', 'Frontend', 'Backend', 'Security', 'Systems & Architecture'] as const;

const CHALLENGE_TYPE_DESCRIPTIONS: Record<string, string> = {
  'Fix Bug': 'Find and repair broken conditions, inversions, or regressions',
  'Build Logic': 'Implement missing functions, algorithms, or components',
  'Code Review': 'Spot hidden auth gaps, edge cases, or race conditions in AI-written code',
  'Refactor': 'Clean up and optimize code structure without altering behavior',
  'Find Bug': 'Spot hidden logic flaws, security vulnerabilities, or bad invariants',
  'Edge Cases': 'Harden logic against extreme bounds, nulls, and exploits',
  'Explain & Analyze': 'Diagnose execution flow and system mechanics in text',
  Other: 'Name your own challenge type',
};

const LEVEL_OPTIONS = LEVEL_DEPTHS.flatMap((depth, index) => {
  const previous = index === 0 ? 0 : LEVEL_DEPTHS[index - 1].max;
  return Array.from({ length: depth.max - previous }, (_, offset) => {
    const value = previous + offset + 1;
    return { value, label: 'Level ' + value + ' · ' + depth.label };
  });
});

const OTHER_TYPE = 'Other';

export function MasterPromptCard({
  selectedTrack,
  selectedLevel,
  selectedType,
  selectedLanguage,
  onOptionsChange,
  onCopiedContinue,
}: MasterPromptCardProps) {
  const [track, setTrack] = useState<number>(selectedTrack ?? 1);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [level, setLevel] = useState<number>(selectedLevel ?? 2);
  // The parent stores the effective type, so a value outside the preset list is a custom "Other" type.
  const isPresetType = (value: string) => (CHALLENGE_TYPES as readonly string[]).includes(value);
  const [type, setType] = useState<string>(
    selectedType === undefined ? 'Fix Bug' : isPresetType(selectedType) ? selectedType : OTHER_TYPE
  );
  const [customType, setCustomType] = useState<string>(
    selectedType !== undefined && !isPresetType(selectedType) ? selectedType : ''
  );
  const isCustomType = type === OTHER_TYPE;
  const effectiveType = isCustomType ? customType.trim() : type;
  const [language, setLanguage] = useState<string>(selectedLanguage ?? 'TypeScript');
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedDialogOpen, setCopiedDialogOpen] = useState<boolean>(false);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(false);

  // Props seed the initial state. The parent remounts this card when the step changes,
  // and only feeds back values this card reported, so no prop-to-state sync is needed.

  const notifyChange = (t: number, lvl: number, typ: string, lang: string) => {
    // A changed setting changes the prompt, so the earlier copy is out of date.
    setCopied(false);
    onOptionsChange?.({
      track: t,
      level: lvl,
      type: typ,
      language: lang,
    });
  };

  const activeTier = LEVEL_DEPTHS.find(depth => level <= depth.max);

  const handleCopyPrompt = async () => {
    const history = getHistory();
    const promptText = generateMasterPrompt({
      track,
      level,
      type: effectiveType,
      language,
      history,
    });

    if (!(await copyText(promptText))) {
      setCopied(false);
      setCopiedDialogOpen(false);
      setManualCopyText(promptText);
      return;
    }
    setManualCopyText(null);
    setCopied(true);
    setCopiedDialogOpen(true);
  };

  return (
    <div className="bg-surface border border-border-subtle rounded-2xl relative">
      {/* 1. Header: what this card does. The copy action sits after the settings it depends on. */}
      <div className="p-5 sm:p-6 border-b border-border-subtle">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Configure your practice prompt</h2>
        <p className="mt-1 text-sm text-foreground">Pick a track, level, type and language. Then copy the prompt.</p>
      </div>

      {/* 2. Structured Settings Sections */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Section A: Focus Track */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-sm font-semibold text-foreground">
              Practice track
            </span>
            <span className="text-xs font-mono text-brand-primary">
              Track {track} of {Object.keys(TRACK_DEFINITIONS).length} selected
            </span>
          </div>

          {/* Domain Category Filter Tabs */}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                aria-pressed={selectedCategory === cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-11 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-selected text-brand-primary border border-brand-primary font-semibold'
                    : 'bg-canvas text-secondary border border-border-subtle hover:text-foreground hover:border-control'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Compact Track Cards Grid (Fits cleanly on screen) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[190px] overflow-y-auto pr-1">
            {Object.entries(TRACK_DEFINITIONS)
              .filter(([, info]) => selectedCategory === 'All' || info.category === selectedCategory)
              .map(([key, info]) => {
                const trkNum = parseInt(key, 10);
                const isSelected = track === trkNum;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setTrack(trkNum);
                      notifyChange(trkNum, level, effectiveType, language);
                    }}
                    className={`text-left p-3 rounded-xl border relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      isSelected
                        ? 'bg-surface border-2 border-brand-primary text-foreground '
                        : 'bg-canvas border-border-subtle text-secondary hover:border-control hover:text-foreground hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-secondary">
                        Track {trkNum}
                      </span>
                      {isSelected && (
                        <span className="text-xs font-semibold text-brand-primary">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-xs sm:text-sm text-foreground mt-1">
                      {info.title}
                    </div>
                    <div className="text-xs text-secondary mt-0.5 line-clamp-1 leading-normal">
                      {info.summary}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-border-subtle">
          <label htmlFor="prompt-level" className="block text-sm font-semibold">Difficulty</label>
          <CustomSelect
            id="prompt-level"
            value={level}
            options={LEVEL_OPTIONS}
            onChange={value => {
              setLevel(value);
              notifyChange(track, value, effectiveType, language);
            }}
          />
          <p className="text-sm text-secondary">{activeTier?.summary}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle">
          <div className="space-y-2">
            <label htmlFor="prompt-type" className="block text-sm font-semibold">Challenge type</label>
            <CustomSelect
              id="prompt-type"
              value={type}
              options={[...CHALLENGE_TYPES, OTHER_TYPE].map(value => ({
                value, label: value, description: CHALLENGE_TYPE_DESCRIPTIONS[value],
              }))}
              onChange={value => {
                setType(value);
                notifyChange(track, level, value === OTHER_TYPE ? customType.trim() : value, language);
              }}
            />
            {isCustomType && (
              <div className="pt-1">
                <label htmlFor="custom-challenge-type" className="sr-only">Your challenge type</label>
                <input
                  id="custom-challenge-type"
                  value={customType}
                  onChange={(event) => {
                    setCustomType(event.target.value);
                    notifyChange(track, level, event.target.value.trim(), language);
                  }}
                  maxLength={40}
                  placeholder="Your challenge type, e.g. Performance tuning"
                  className="w-full bg-surface border-2 border-control rounded-xl px-4 py-2 text-xs text-foreground placeholder:text-secondary focus:border-brand-primary focus:outline-none"
                />
                {!customType.trim() && (
                  <p className="mt-1 text-xs text-foreground">Name the type to copy the prompt.</p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="prompt-language" className="block text-sm font-semibold">Language</label>
            <CustomSelect
              id="prompt-language"
              value={language}
              options={SUPPORTED_LANGUAGES.map(value => ({ value, label: value }))}
              onChange={value => {
                setLanguage(value);
                notifyChange(track, level, effectiveType, value);
              }}
            />
          </div>
        </div>
      </div>

      {/* 3. Footer: copy the prompt, with a clear result, and an optional preview. */}
      <div className="p-4 sm:p-5 bg-surface border-t border-border-subtle space-y-3 rounded-b-2xl">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            aria-expanded={showPreview}
            className="inline-flex min-h-11 items-center gap-1 text-sm text-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
          >
            {showPreview ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{showPreview ? 'Hide prompt text' : 'Preview prompt text'}</span>
          </button>

          <button
            onClick={handleCopyPrompt}
            type="button"
            disabled={!effectiveType}
            className="inline-flex min-h-11 items-center justify-center gap-2 px-5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            {copied ? (
              <Check className="w-4 h-4 text-brand-primary-foreground" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 text-brand-primary-foreground" aria-hidden="true" />
            )}
            <span>{copied ? 'Copy again' : 'Copy prompt'}</span>
          </button>
        </div>

        <p role="status" aria-live="polite" className="text-sm text-foreground empty:hidden sm:text-right">
          {copied ? 'Prompt copied. Paste it into your AI chat, then press Next.' : ''}
        </p>

        {manualCopyText && (
          <ManualCopyFallback label="Master prompt" text={manualCopyText} onClose={() => setManualCopyText(null)} />
        )}
      </div>

      {/* Collapsible Prompt Preview */}
      {showPreview && (
        <div className="p-4 mx-5 mb-5 rounded-xl bg-canvas border border-border-subtle font-mono text-xs text-foreground max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed shadow-inner">
          {generateMasterPrompt({
            track,
            level,
            type: effectiveType,
            language,
            history: getHistory(),
          })}
        </div>
      )}

      <PromptCopiedDialog
        isOpen={copiedDialogOpen}
        onClose={() => setCopiedDialogOpen(false)}
        onContinue={onCopiedContinue}
        continueLabel="Next: paste the reply"
        mode="idea"
      />
    </div>
  );
}
