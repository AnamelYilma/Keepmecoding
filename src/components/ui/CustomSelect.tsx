'use client';

import { useId, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { useAutoPosition } from '@/hooks/useAutoPosition';

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
  description?: string;
}

export interface CustomSelectProps<T extends string | number = string> {
  id?: string;
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** Underlined text inside a sentence instead of a boxed field. */
  inline?: boolean;
  'aria-label'?: string;
}

export function CustomSelect<T extends string | number = string>({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  className = '',
  disabled = false,
  inline = false,
  'aria-label': ariaLabel,
}: CustomSelectProps<T>) {
  const generatedId = useId();
  const selectId = id || generatedId;

  const {
    isOpen,
    placement,
    maxHeight,
    triggerRef,
    popoverRef,
    toggle,
    open,
    close,
  } = useAutoPosition({
    preferredPlacement: 'bottom',
    minHeight: 140,
    maxHeight: 400, // fits 8 options (e.g. domain list with Other) without a hidden scroll; still shrinks to the viewport
    offset: 6,
  });

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!isOpen) return;
    const list = popoverRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list?.firstElementChild;
    if (active instanceof HTMLElement) active.focus();
  }, [isOpen, popoverRef]);

  const positionClass =
    placement === 'bottom'
      ? 'top-full mt-1 origin-top'
      : 'bottom-full mb-1 origin-bottom';

  return (
    <div className={`relative ${inline ? 'inline-block' : 'w-full'} ${className}`}>
      <button
        id={selectId}
        ref={(node) => { triggerRef.current = node; }}
        type="button"
        disabled={disabled || options.length === 0}
        aria-controls={isOpen ? selectId + '-list' : undefined}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            open();
          }
        }}
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        className={inline ? 'wish-trigger' : `w-full min-h-11 flex items-center justify-between rounded-lg border bg-canvas px-3 py-2 text-sm text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary ${
          isOpen
            ? 'border-brand-primary ring-1 ring-brand-primary bg-surface'
            : 'border-control hover:border-foreground hover:bg-surface-hover'
        }`}
      >
        <span className={inline ? undefined : 'truncate'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        {!inline && <ChevronDown
          className={`w-4 h-4 text-secondary shrink-0 ml-2 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-brand-primary' : ''
          }`}
          aria-hidden="true"
        />}
      </button>

      {isOpen && (
        <div
          ref={popoverRef}
          role="listbox"
          id={selectId + '-list'}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== triggerRef.current) close();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              close();
              return;
            }
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'));
            const index = items.indexOf(event.target as HTMLButtonElement);
            const next: Record<string, number> = {
              ArrowDown: Math.min(index + 1, items.length - 1),
              ArrowUp: Math.max(index - 1, 0),
              Home: 0,
              End: items.length - 1,
            };
            if (Object.hasOwn(next, event.key)) {
              event.preventDefault();
              items[next[event.key]]?.focus();
            }
          }}
          aria-labelledby={selectId}
          style={{ maxHeight: `${maxHeight}px` }}
          className={`absolute left-0 ${positionClass} z-50 ${inline ? 'w-80 font-sans' : 'w-full'} min-w-0 rounded-xl border border-border-subtle bg-surface p-1 overflow-y-auto `}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={String(option.value)}
                tabIndex={-1}
                role="option"
                aria-selected={isSelected}
                type="button"
                onClick={() => {
                  triggerRef.current?.focus();
                  onChange(option.value);
                  close();
                }}
                className={`w-full min-h-11 flex items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer text-left focus-visible:outline-offset-[-2px] ${
                  isSelected
                    ? 'bg-selected text-foreground font-semibold border border-control'
                    : 'text-foreground hover:bg-surface-hover hover:text-foreground'
                }`}
              >
                <div className="flex flex-col text-left min-w-0 mr-2">
                  <span className="break-words">{option.label}</span>
                  {option.description && (
                    <span className="text-xs text-secondary font-normal break-words">
                      {option.description}
                    </span>
                  )}
                </div>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-brand-primary shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
