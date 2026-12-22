'use client';

import { useState } from 'react';
import { navigateTabs } from './tabNavigation';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, FileCode, Lock, RotateCcw } from 'lucide-react';

interface CodeDrill {
  id: string;
  studioId: string;
  lang: string;
  file: string;
  readonly: string;
  header: string;
  footer: string;
  brokenLine: string;
  fixedGuard: string;
  fixedLogic: string;
  tests: { name: string; passOnFixOnly: boolean }[];
}

const CODE_DRILLS: CodeDrill[] = [
  {
    id: 'ts',
    studioId: 'ts-l1-expiry-guard',
    lang: 'TypeScript',
    file: 'src/solution.ts',
    readonly: 'src/types.ts',
    header: 'export function isTokenExpired(exp: number, now: number, skew = 0): boolean {',
    footer: '}',
    brokenLine: '  return exp >= now;',
    fixedGuard: '  if (!Number.isFinite(exp) || exp <= 0) return true;',
    fixedLogic: '  return exp <= now - Math.max(0, skew);',
    tests: [
      { name: 'Expired timestamp (1000 <= 1500)', passOnFixOnly: true },
      { name: 'Clock-skew tolerance (1490, skew 30)', passOnFixOnly: true },
      { name: 'Zero or NaN epoch rejected', passOnFixOnly: true },
    ],
  },
  {
    id: 'py',
    studioId: 'py-l1-input-sanitizer',
    lang: 'Python',
    file: 'solution.py',
    readonly: 'tests/spec.py',
    header: 'def slugify(text: str) -> str:',
    footer: '',
    brokenLine: '  return text',
    fixedGuard: "  cleaned = re.sub(r'[^a-z0-9\\s_-]', '', text.lower().strip())",
    fixedLogic: "  return re.sub(r'[\\s_]+', '-', cleaned).strip('-')",
    tests: [
      { name: 'Punctuation stripped ("What\'s New!")', passOnFixOnly: true },
      { name: 'Spaces collapsed ("Clean   Code")', passOnFixOnly: true },
      { name: 'Boundary hyphens trimmed ("---Keep---")', passOnFixOnly: true },
    ],
  },
  {
    id: 'go',
    studioId: 'go-l3-bearer-auth',
    lang: 'Go',
    file: 'solution.go',
    readonly: 'types.go',
    header: 'func ParseBearerToken(header string) AuthResult {',
    footer: '}',
    brokenLine: '  return AuthResult{Valid: false, Error: "missing_header"}',
    fixedGuard: '  if !strings.HasPrefix(strings.ToLower(t), "bearer ") { return invalidScheme() }',
    fixedLogic: '  tok := strings.TrimSpace(t[7:])\n  if tok == "" { return missingToken() }\n  return AuthResult{Valid: true, Token: tok}',
    tests: [
      { name: 'Case-insensitive "bearer" prefix accepted', passOnFixOnly: true },
      { name: 'Non-Bearer scheme returns invalid_scheme', passOnFixOnly: true },
      { name: 'Blank token returns missing_token', passOnFixOnly: true },
    ],
  },
  {
    id: 'rust',
    studioId: 'rust-l4-timing-safe-compare',
    lang: 'Rust',
    file: 'src/solution.rs',
    readonly: 'tests/timing.rs',
    header: 'pub fn timing_safe_equal(a: &str, b: &str) -> bool {',
    footer: '}',
    brokenLine: '  a == b',
    fixedGuard: '  let mut mismatch = if a.len() == b.len() { 0u8 } else { 1u8 };',
    fixedLogic: '  for i in 0..a.len().max(b.len()) { mismatch |= byte(a, i) ^ byte(b, i); }\n  mismatch == 0',
    tests: [
      { name: 'Identical secrets return true', passOnFixOnly: true },
      { name: 'Length mismatch runs full loop', passOnFixOnly: true },
      { name: 'Tail difference caught via XOR fold', passOnFixOnly: true },
    ],
  },
];

export default function StudioCodeBox() {
  const [drillId, setDrillId] = useState('ts');
  const [appliedFix, setAppliedFix] = useState(false);

  const drill = CODE_DRILLS.find((d) => d.id === drillId) ?? CODE_DRILLS[0];
  const passedCount = appliedFix ? drill.tests.length : 0;
  const toggleClass = (active: boolean) =>
    `min-h-[44px] rounded-md px-3 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
      active ? 'bg-brand-primary font-semibold text-brand-primary-foreground' : 'text-secondary hover:bg-surface-hover hover:text-foreground'
    }`;

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-border-subtle bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 font-mono text-sm">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <FileCode size={14} aria-hidden="true" />
            <span>{drill.file}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-secondary">
            <Lock size={14} aria-hidden="true" />
            <span>{drill.readonly}</span>
            <span className="sr-only">(read-only)</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div className="flex flex-wrap gap-1" role="tablist" onKeyDown={navigateTabs} aria-label="Preview language">
            {CODE_DRILLS.map((item) => {
              const selected = item.id === drill.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`preview-tab-${item.id}`}
                  aria-controls="preview-panel"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setDrillId(item.id);
                    setAppliedFix(false);
                  }}
                  className={toggleClass(selected)}
                >
                  {item.lang}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setAppliedFix(false)}
            aria-label="Reset code preview"
            className="inline-flex size-11 items-center justify-center rounded-md text-secondary hover:bg-surface-hover hover:text-foreground"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div id="preview-panel" role="tabpanel" aria-labelledby={`preview-tab-${drill.id}`} className="grid grid-cols-1 divide-y divide-border-subtle lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="flex min-w-0 flex-col justify-between lg:col-span-7">
          {/* Long lines scroll inside the code area, never the page. */}
          <pre className="overflow-x-auto bg-canvas p-4 font-mono text-sm leading-relaxed sm:p-5" tabIndex={0} aria-label={`${drill.lang} code`}>
            <code>
              <span className="text-foreground">{drill.header}</span>
              {'\n'}
              {appliedFix ? (
                <>
                  <span className="text-status-pass">{drill.fixedGuard}</span>
                  {'\n'}
                  <span className="text-status-pass">{drill.fixedLogic}</span>
                </>
              ) : (
                <>
                  <span className="text-secondary">{'  // TODO: Handle boundary and invalid inputs'}</span>
                  {'\n'}
                  <span className="text-status-fail">{drill.brokenLine}</span>
                </>
              )}
              {drill.footer ? '\n' : ''}
              {drill.footer ? <span className="text-foreground">{drill.footer}</span> : null}
            </code>
          </pre>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-2">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Code version">
              <button type="button" aria-pressed={!appliedFix} onClick={() => setAppliedFix(false)} className={toggleClass(!appliedFix)}>
                Starter code
              </button>
              <button type="button" aria-pressed={appliedFix} onClick={() => setAppliedFix(true)} className={toggleClass(appliedFix)}>
                Hand-written fix
              </button>
            </div>
            <Link
              href={`/studio?builtin=${drill.studioId}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span>Solve in Studio</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="p-4 sm:p-5 lg:col-span-5">
          <div aria-live="polite">
            <p className={`flex items-center gap-2 font-mono text-sm font-bold tabular-nums ${appliedFix ? 'text-status-pass' : 'text-status-fail'}`}>
              {appliedFix ? (
                <CheckCircle2 size={18} className="shrink-0 text-status-pass" aria-hidden="true" />
              ) : (
                <AlertCircle size={18} className="shrink-0 text-status-fail" aria-hidden="true" />
              )}
              <span>
                {appliedFix ? 'Pass' : 'Fail'}: {passedCount} of {drill.tests.length} tests pass
              </span>
            </p>
            <p className="mt-1 text-sm text-secondary">
              {appliedFix
                ? 'The fix handles the boundary and invalid inputs.'
                : 'The starter code misses the boundary checks.'}
            </p>
          </div>

          <ul className="mt-4 border-t border-border-subtle">
            {drill.tests.map((test) => (
              <li key={test.name} className="flex items-start justify-between gap-3 border-b border-border-subtle py-2 font-mono text-sm">
                <span className="min-w-0 text-foreground">{test.name}</span>
                <span className={appliedFix ? 'shrink-0 text-status-pass' : 'shrink-0 text-status-fail'}>
                  {appliedFix ? 'pass' : 'fail'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
