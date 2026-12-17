'use client';

import { useState, useRef, useEffect } from 'react';
import { Copy, Check, Layers, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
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

interface MasterPromptCardProps {
  onGoToWorkspace?: () => void;
  nextStepLabel?: string;
  onQuickLoadSample?: () => void;
  selectedTrack?: number;
  selectedLevel?: number;
  selectedType?: string;
  selectedLanguage?: string;
  onOptionsChange?: (options: { track: number; level: number; type: string; language: string }) => void;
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

// Tiers mirror the prompt's level depth bands: a level sets size and rigor, never the topic.
const LEVEL_TIERS = LEVEL_DEPTHS.map((depth, index) => {
  const min = index === 0 ? 1 : LEVEL_DEPTHS[index - 1].max + 1;
  return { range: `${min} to ${depth.max}`, max: depth.max, defaultLevel: min, label: depth.label, desc: depth.summary };
});

function getTierForLevel(lvl: number) {
  return LEVEL_TIERS.find((tier) => lvl <= tier.max) ?? LEVEL_TIERS[LEVEL_TIERS.length - 1];
}

const OTHER_TYPE = 'Other';

export function MasterPromptCard({
  onGoToWorkspace,
  nextStepLabel,
  selectedTrack,
  selectedLevel,
  selectedType,
  selectedLanguage,
  onOptionsChange,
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
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(false);

  // Sync with prop changes if provided
  useEffect(() => {
    if (selectedTrack !== undefined) setTrack(selectedTrack);
  }, [selectedTrack]);

  useEffect(() => {
    if (selectedLevel !== undefined) setLevel(selectedLevel);
  }, [selectedLevel]);

  useEffect(() => {
    if (selectedType === undefined) return;
    if ((CHALLENGE_TYPES as readonly string[]).includes(selectedType)) {
      setType(selectedType);
    } else {
      setType(OTHER_TYPE);
      setCustomType(selectedType);
    }
  }, [selectedType]);

  useEffect(() => {
    if (selectedLanguage !== undefined) setLanguage(selectedLanguage);
  }, [selectedLanguage]);

  const notifyChange = (t: number, lvl: number, typ: string, lang: string) => {
    onOptionsChange?.({
      track: t,
      level: lvl,
      type: typ,
      language: lang,
    });
  };

  // Custom Dropdown states
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState<boolean>(false);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState<boolean>(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isTypeDropdownOpen && typeDropdownRef.current) {
      typeDropdownRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isTypeDropdownOpen]);

  useEffect(() => {
    if (isLangDropdownOpen && langDropdownRef.current) {
      langDropdownRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isLangDropdownOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setIsLangDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsTypeDropdownOpen(false);
        setIsLangDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const activeTier = getTierForLevel(level);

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
      setManualCopyText(promptText);
      return;
    }
    setManualCopyText(null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (onGoToWorkspace) {
      setTimeout(() => {
        onGoToWorkspace();
      }, 600);
    }
  };

  return (
    <div className="bg-[#11131A] border border-white/10 rounded-2xl shadow-2xl relative">
      {/* 1. Header Bar: Title and BOTH Action Buttons at TOP */}
      <div className="p-5 sm:p-6 border-b border-white/8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#090A0F] border border-white/10 flex items-center justify-center text-[#88BDA4] shadow-sm shrink-0">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100">
                Configure Practice Prompt
              </h2>
            </div>
          </div>

          {/* Primary Action Buttons: Copy Prompt AND Next placed together at TOP */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleCopyPrompt}
              type="button"
              disabled={!effectiveType}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#88BDA4] hover:bg-[#9cd1b8] text-[#090A0F] font-semibold text-xs tracking-wide shadow-md shadow-[#88BDA4]/20 active:scale-[0.98] transition-all shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#090A0F]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-[#090A0F]" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied Prompt' : 'Copy Prompt'}</span>
            </button>

            {onGoToWorkspace && (
              <button
                type="button"
                onClick={onGoToWorkspace}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/12 bg-[#181d2a] hover:bg-[#202738] text-white font-semibold text-xs tracking-wide shadow-sm active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] whitespace-nowrap"
              >
                <span>{nextStepLabel || 'Next: Paste Challenge'}</span>
                <ArrowRight className="w-4 h-4 text-[#88BDA4]" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {manualCopyText && (
          <div className="mt-4">
            <ManualCopyFallback label="Master prompt" text={manualCopyText} onClose={() => setManualCopyText(null)} />
          </div>
        )}
      </div>

      {/* 2. Structured Settings Sections */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Section A: Focus Track */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
              01. Practice Track
            </span>
            <span className="text-xs font-mono text-[#88BDA4]">
              Track {track} of {Object.keys(TRACK_DEFINITIONS).length} selected
            </span>
          </div>

          {/* Domain Category Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#88BDA4] whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#88BDA4]/15 text-[#88BDA4] border border-[#88BDA4]/40 font-semibold'
                    : 'bg-[#090A0F] text-zinc-400 border border-white/8 hover:text-zinc-200 hover:border-white/20'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Compact Track Cards Grid (Fits cleanly on screen) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[190px] overflow-y-auto pr-1">
            {Object.entries(TRACK_DEFINITIONS)
              .filter(([_, info]) => selectedCategory === 'All' || info.category === selectedCategory)
              .map(([key, info]) => {
                const trkNum = parseInt(key, 10);
                const isSelected = track === trkNum;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTrack(trkNum);
                      notifyChange(trkNum, level, type, language);
                    }}
                    className={`text-left p-3 rounded-xl border transition-all relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                      isSelected
                        ? 'bg-[#181d28] border-2 border-[#88BDA4] text-white shadow-md'
                        : 'bg-[#090A0F] border-white/8 text-zinc-400 hover:border-white/20 hover:text-zinc-200 hover:bg-[#11141c]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Track {trkNum}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#88BDA4] bg-[#88BDA4]/15 px-2 py-0.5 rounded-md border border-[#88BDA4]/30">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-xs sm:text-sm text-zinc-100 mt-1 truncate">
                      {info.title}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1 leading-normal">
                      {info.summary}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Section B: Difficulty Level (Compact Segmented Tier Row + Slim Slider) */}
        <div className="space-y-2.5 pt-2 border-t border-white/6">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
              02. Target Level
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold text-[#88BDA4] bg-[#88BDA4]/10 border border-[#88BDA4]/25 px-2.5 py-0.5 rounded-md">
                Level {level} of 12
              </span>
              <span className="text-zinc-600 text-xs">|</span>
              <span className="text-xs text-zinc-300 font-medium">{activeTier.label}</span>
            </div>
          </div>

          {/* Compact 4-Segment Tier Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LEVEL_TIERS.map((tier) => {
              const isCurrentTier = activeTier.range === tier.range;
              return (
                <button
                  key={tier.range}
                  type="button"
                  onClick={() => {
                    setLevel(tier.defaultLevel);
                    notifyChange(track, tier.defaultLevel, type, language);
                  }}
                  className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                    isCurrentTier
                      ? 'bg-[#181d28] border-2 border-[#88BDA4] text-white shadow-sm ring-1 ring-[#88BDA4]/30'
                      : 'bg-[#090A0F] border-white/8 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-mono text-[10px] font-semibold text-zinc-400">
                    Levels {tier.range}
                  </div>
                  <div className="font-medium text-xs text-zinc-200 truncate mt-0.5">
                    {tier.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* High-Contrast Slider for Fine-Tuning */}
          <input
            id="difficulty-level-slider"
            aria-label="Difficulty level from 1 to 12"
            type="range"
            min="1"
            max="12"
            value={level}
            onChange={(e) => {
              const newLvl = parseInt(e.target.value, 10);
              setLevel(newLvl);
              notifyChange(track, newLvl, type, language);
            }}
            className="w-full custom-slider cursor-pointer"
          />
        </div>

        {/* Section C: Format & Language (Immediately visible, no scrolling needed!) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/6">
          {/* Custom Challenge Type Dropdown */}
          <div className="space-y-1.5" ref={typeDropdownRef}>
            <label className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300 block">
              03. Challenge Type
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsTypeDropdownOpen((prev) => !prev);
                  setIsLangDropdownOpen(false);
                }}
                aria-haspopup="listbox"
                aria-expanded={isTypeDropdownOpen}
                className={`w-full flex items-center justify-between bg-[#161922] border-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer ${
                  isTypeDropdownOpen
                    ? 'border-[#88BDA4] ring-2 ring-[#88BDA4]/20 bg-[#1b212e]'
                    : 'border-zinc-700/80 hover:border-zinc-500 hover:bg-[#1a1f2b]'
                }`}
              >
                <span>{type}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#88BDA4] transition-transform duration-200 ${
                    isTypeDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isTypeDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-2 rounded-xl bg-[#0e1118] border-2 border-zinc-700/80 p-1.5 shadow-2xl z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 max-h-56 overflow-y-auto"
                >
                  {[...CHALLENGE_TYPES, OTHER_TYPE].map((t) => {
                    const isSelected = type === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setType(t);
                          notifyChange(track, level, t === OTHER_TYPE ? customType.trim() : t, language);
                          setIsTypeDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-[#1e2636] text-white border border-[#88BDA4]/40 font-semibold'
                            : 'text-zinc-300 hover:bg-[#151922] hover:text-white'
                        }`}
                      >
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="text-zinc-100 font-medium">{t}</div>
                          {CHALLENGE_TYPE_DESCRIPTIONS[t] && (
                            <div className="text-[10px] text-zinc-400 truncate mt-0.5 font-normal">
                              {CHALLENGE_TYPE_DESCRIPTIONS[t]}
                            </div>
                          )}
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#88BDA4]" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {isCustomType && (
              <div className="pt-1.5">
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
                  className="w-full bg-[#161922] border-2 border-zinc-700/80 rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#88BDA4] focus:outline-none"
                />
                {!customType.trim() && (
                  <p className="mt-1 text-[11px] text-zinc-500">Name the type to copy the prompt.</p>
                )}
              </div>
            )}
          </div>

          {/* Custom Language Dropdown */}
          <div className="space-y-1.5" ref={langDropdownRef}>
            <label className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300 block">
              04. Primary Language
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsLangDropdownOpen((prev) => !prev);
                  setIsTypeDropdownOpen(false);
                }}
                aria-haspopup="listbox"
                aria-expanded={isLangDropdownOpen}
                className={`w-full flex items-center justify-between bg-[#161922] border-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer ${
                  isLangDropdownOpen
                    ? 'border-[#88BDA4] ring-2 ring-[#88BDA4]/20 bg-[#1b212e]'
                    : 'border-zinc-700/80 hover:border-zinc-500 hover:bg-[#1a1f2b]'
                }`}
              >
                <span>{language}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#88BDA4] transition-transform duration-200 ${
                    isLangDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isLangDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-2 rounded-xl bg-[#0e1118] border-2 border-zinc-700/80 p-1.5 shadow-2xl z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 max-h-56 overflow-y-auto"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const isSelected = language === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setLanguage(lang);
                          notifyChange(track, level, type, lang);
                          setIsLangDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1e2636] text-white border border-[#88BDA4]/40 font-semibold'
                            : 'text-zinc-300 hover:bg-[#151922] hover:text-white'
                        }`}
                      >
                        <span>{lang}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#88BDA4]" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Footer Bar: ONLY Preview Toggle (ZERO duplicate buttons!) */}
      <div className="p-4 sm:p-5 bg-[#0d0f17] border-t border-white/8 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowPreview(!showPreview)}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] rounded"
        >
          {showPreview ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{showPreview ? 'Hide prompt preview' : 'Preview prompt text'}</span>
        </button>

        <span className="font-mono text-[11px] text-zinc-500 hidden sm:inline">
          Ready to copy to external AI
        </span>
      </div>

      {/* Collapsible Prompt Preview */}
      {showPreview && (
        <div className="p-4 mx-5 mb-5 rounded-xl bg-[#07080C] border border-white/10 font-mono text-[11px] text-zinc-300 max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed shadow-inner">
          {generateMasterPrompt({
            track,
            level,
            type: effectiveType,
            language,
            history: getHistory(),
          })}
        </div>
      )}
    </div>
  );
}
