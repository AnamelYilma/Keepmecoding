'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  BookOpen,
  ChevronLeft,
  ChevronDown,
  Check,
} from 'lucide-react';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import { ValidationFeedback } from './ValidationFeedback';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { Challenge } from '@/lib/types/challenge';

interface PasteChallengeBoxProps {
  onStartChallenge: (challenge: Challenge) => void;
  onGoToPrompt?: () => void;
}

export function PasteChallengeBox({
  onStartChallenge,
  onGoToPrompt,
}: PasteChallengeBoxProps) {
  const [rawText, setRawText] = useState<string>('');
  const [selectedSampleId, setSelectedSampleId] = useState<string>('');
  const [isSampleDropdownOpen, setIsSampleDropdownOpen] = useState<boolean>(false);
  const [inputWarning, setInputWarning] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside or escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSampleDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsSampleDropdownOpen(false);
      }
    }
    if (isSampleDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSampleDropdownOpen]);

  // Live validation
  const validation = useMemo(() => {
    if (!rawText.trim()) return null;
    return validateRawChallenge(rawText);
  }, [rawText]);

  const handleSelectSample = (sampleId: string) => {
    setSelectedSampleId(sampleId);
    setIsSampleDropdownOpen(false);
    setInputWarning(null);
    const sample = SAMPLE_CHALLENGES.find((s) => s.id === sampleId);
    if (sample) {
      setRawText(sample.raw);
    }
  };

  const handleQuickSample = () => {
    setInputWarning(null);
    if (SAMPLE_CHALLENGES.length > 0) {
      setSelectedSampleId(SAMPLE_CHALLENGES[0].id);
      setRawText(SAMPLE_CHALLENGES[0].raw);
    }
  };

  const handleLaunch = () => {
    if (!rawText.trim()) {
      setInputWarning('Editor is empty. Paste your AI challenge block below, or click "Load Sample" to load a challenge first.');
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
      return;
    }
    setInputWarning(null);
    const val = validateRawChallenge(rawText);
    if (val.valid && val.challenge) {
      onStartChallenge(val.challenge);
    }
  };

  const handleStart = () => {
    handleLaunch();
  };

  const handleClear = () => {
    setRawText('');
    setInputWarning(null);
  };

  const handleScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const isEmpty = !rawText.trim();
  const isValid = validation?.valid === true;

  const linesCount = useMemo(() => {
    if (!rawText) return 12;
    const count = rawText.split('\n').length;
    return Math.max(count, 12);
  }, [rawText]);

  return (
    <div className="bg-surface border border-border-subtle rounded-2xl relative">
      {/* 1. Header: what to do here. The launch action sits beside the validation result. */}
      <div className="p-5 sm:p-7 border-b border-border-subtle space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground">Paste your challenge</h2>
          <p className="text-sm text-foreground mt-1 leading-relaxed">
            Paste the whole AI reply below. No reply yet? Load a sample to try the flow.
          </p>
        </div>

        {/* 2. Toolbar: sample picker and Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Custom Popover Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsSampleDropdownOpen((prev) => !prev)}
                aria-expanded={isSampleDropdownOpen}
                aria-haspopup="listbox"
                aria-label="Select sample challenge"
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:min-h-9 ${
                  isSampleDropdownOpen
                    ? 'bg-surface-elevated border-brand-primary text-foreground ring-1 ring-brand-primary'
                    : 'bg-canvas border-border-subtle text-foreground hover:border-control hover:text-foreground'
                }`}
              >
                <span className="max-w-[180px] truncate">
                  {selectedSampleId
                    ? SAMPLE_CHALLENGES.find((s) => s.id === selectedSampleId)?.label.split(' - ')[0] || 'Sample loaded'
                    : 'Load a sample'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-secondary transition-transform duration-200 ${
                    isSampleDropdownOpen ? 'rotate-180 text-brand-primary' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {/* Popover Dropdown Menu */}
              {isSampleDropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Sample challenges"
                  className="absolute left-0 top-full mt-2 w-[min(20rem,calc(100vw-3rem))] rounded-xl bg-surface border-2 border-control p-1 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-2 py-2 text-xs font-medium text-foreground border-b border-border-subtle mb-1">
                    Built-in samples
                  </div>
                  <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
                    {SAMPLE_CHALLENGES.map((sample) => {
                      const isSelected = selectedSampleId === sample.id;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectSample(sample.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                            isSelected
                              ? 'bg-surface-elevated text-foreground border border-brand-primary'
                              : 'text-foreground hover:bg-surface-hover hover:text-foreground'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-foreground truncate text-xs">
                              {sample.label}
                            </div>
                            <div className="flex items-center gap-2 mt-1 font-mono text-xs text-secondary">
                              <span className="text-brand-primary">Track {sample.track}</span>
                              <span>•</span>
                              <span>Level {sample.level}</span>
                              <span>•</span>
                              <span>{sample.language}</span>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleClear}
            disabled={isEmpty}
            className="inline-flex min-h-11 items-center gap-1 px-3 rounded-lg bg-canvas text-foreground hover:text-foreground border border-border-subtle sm:min-h-9 hover:border-control disabled:opacity-30 disabled:hover:text-secondary transition-colors text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            title="Clear textarea"
            aria-label="Clear challenge input"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* 3. Editor Surface with Guidance and Line Numbers */}
      <div className="p-5 sm:p-7 space-y-4">
        {/* Warning notification if user attempts to launch without any input */}
        {inputWarning && (
          <div role="alert" className="p-4 rounded-xl bg-surface border border-border-subtle text-sm text-status-warn flex flex-wrap items-center justify-between gap-3">
            <span>{inputWarning}</span>
            <button
              type="button"
              onClick={handleQuickSample}
              className="min-h-11 underline hover:text-foreground font-semibold cursor-pointer shrink-0 sm:min-h-0"
            >
              Load quick demo
            </button>
          </div>
        )}

        <div className="relative flex h-80 sm:h-[26rem] rounded-xl border-2 border-control bg-canvas focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary overflow-hidden shadow-inner">
          {/* Gutter */}
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-12 py-4 pl-2 pr-4 font-mono text-xs font-semibold text-secondary bg-surface border-r border-control select-none text-right overflow-hidden shrink-0 leading-[1.625rem]"
          >
            {Array.from({ length: linesCount }, (_, i) => (
              <div key={i + 1}>{i + 1}</div>
            ))}
          </div>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            onScroll={handleScroll}
            rows={12}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (inputWarning) setInputWarning(null);
            }}
            aria-label="Raw challenge specification block"
            placeholder={`---METADATA---
track: 1
level: 2
type: Fix
editableLanguage: typescript
editableFiles: src/token-validator.ts

---TASK---
Describe task specifications here...

---FILE: src/token-validator.ts---
// Code to inspect and modify...

---TESTS---
// Test cases...

---REFERENCE---
// Correct reference answer...`}
            className="w-full bg-canvas p-4 text-xs font-mono text-foreground placeholder:text-secondary focus:outline-none resize-none h-full overflow-y-auto leading-[1.625rem]"
            spellCheck={false}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                if (isValid && validation?.challenge) {
                  handleStart();
                }
              }
            }}
          />
        </div>

        {/* Live Validation Bar: launch lives here, next to the result. */}
        <div>
        {isEmpty ? (
          <div className="p-4 rounded-xl bg-surface border border-control text-sm text-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span role="status">Waiting for a challenge. Paste the AI reply above.</span>
            <button
              type="button"
              onClick={handleQuickSample}
              className="inline-flex min-h-11 items-center gap-1 self-start rounded-lg border border-control bg-surface-elevated px-3 text-sm font-semibold text-foreground hover:bg-surface-elevated transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-auto sm:min-h-9"
            >
              <BookOpen className="w-4 h-4 text-brand-primary" aria-hidden="true" />
              <span>Load quick demo</span>
            </button>
          </div>
        ) : isValid && validation.challenge ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-surface border-2 border-brand-primary text-sm">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-brand-primary" aria-hidden="true" />
              <div className="text-foreground" role="status">
                <p className="font-semibold text-foreground">Challenge is valid</p>
                <p className="mt-0.5 text-foreground">
                  Track {validation.challenge.metadata.track} · Level {validation.challenge.metadata.level} ·{' '}
                  {validation.challenge.metadata.editableLanguage} · {validation.challenge.files.length}{' '}
                  {validation.challenge.files.length === 1 ? 'file' : 'files'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="inline-flex min-h-11 items-center justify-center gap-2 px-5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span>Open in editor</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          validation && !validation.valid && (
            <ValidationFeedback errors={validation.errors} fixPrompt={validation.fixPrompt} />
          )
        )}
        </div>
      </div>

      {/* 4. Footer Actions */}
      <div className="p-5 sm:p-7 pt-4 bg-surface border-t border-border-subtle rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          {onGoToPrompt && (
            <button
              type="button"
              onClick={onGoToPrompt}
              className="inline-flex min-h-11 items-center gap-1 text-sm text-foreground hover:text-foreground transition-colors font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}
        </div>

        <span className="text-xs text-secondary">Tip: Ctrl+Enter opens a valid challenge.</span>
      </div>
    </div>
  );
}
