import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Pick',
    note: 'Built-in drills, custom prompt, or MCP.',
    href: '/challenges',
    cta: 'Library',
    featured: false,
  },
  {
    num: '02',
    title: 'Write',
    note: 'Locked specs. Zero AI fill.',
    href: '/prompt',
    cta: 'Prompt Wizard',
    featured: true,
  },
  {
    num: '03',
    title: 'Pass',
    note: 'Review the reference solution.',
    href: '/settings/agents',
    cta: 'MCP Agents',
    featured: false,
  },
];

export default function ValuePillars() {
  return (
    <section
      id="how"
      className="scroll-mt-20 border-b border-border-subtle bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.16em] text-secondary">
          <span className="text-brand-primary">01 // THE LOOP</span>
          <span>PRIVATE INVITES · NO AI FILL</span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.num}
              className={`flex flex-col justify-between gap-3 border-t-2 pt-5 ${step.featured ? 'border-brand-primary' : 'border-border-subtle'}`}
            >
              <div className="space-y-3">
                <span className="inline-block font-mono text-xs font-bold text-brand-primary">
                  {step.num}
                </span>
                <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
                  {step.title}
                </h2>
                <p className="text-sm text-secondary">{step.note}</p>
              </div>

              <Link
                href={step.href}
                className="inline-flex min-h-11 items-center gap-1.5 self-start rounded font-mono text-xs font-semibold text-brand-primary transition-colors hover:text-brand-primary-hover focus-visible:outline-brand-primary focus-visible:outline-offset-4"
              >
                <span>{step.cta}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
