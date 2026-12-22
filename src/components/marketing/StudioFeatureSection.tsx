import Link from 'next/link';
import { ArrowRight, Code2, Lock, ListChecks, CheckCircle2 } from 'lucide-react';
import StudioCodeBox from './StudioCodeBox';

const STUDIO_SPECS = [
  {
    icon: Lock,
    title: 'Locked Contracts',
    note: 'Types and test fixtures stay read-only.',
  },
  {
    icon: Code2,
    title: 'No AI Suggestions',
    note: 'No AI ghost text inside the editor.',
  },
  {
    icon: ListChecks,
    title: 'Server Judge',
    note: 'Checks behavior, validation, and edge cases.',
  },
  {
    icon: CheckCircle2,
    title: 'Hidden Reference',
    note: 'Revealed after passing or giving up.',
  },
];

export default function StudioFeatureSection() {
  return (
    <section
      id="studio"
      className="scroll-mt-20 border-b border-border-subtle bg-canvas"
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-4 lg:col-span-5">
            <span className="block font-mono text-xs uppercase tracking-[0.16em] text-brand-primary">
              02 // ISOLATED STUDIO
            </span>
            <h2 className="text-balance text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Read-only context. Hand-written code.
            </h2>
            <p className="text-sm leading-relaxed text-secondary">
              Every challenge separates locked system files from the solution files you edit yourself.
            </p>
            <div className="pt-1">
              <Link
                href="/studio?builtin=ts-l1-expiry-guard"
                className="inline-flex min-h-11 items-center gap-1.5 rounded font-mono text-xs font-semibold text-brand-primary transition-colors hover:text-brand-primary-hover focus-visible:outline-brand-primary focus-visible:outline-offset-4"
              >
                <span>Open Studio Sample</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            {STUDIO_SPECS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 border-t border-border-subtle py-4"
                >
                  <div className="mt-1 text-brand-primary">
                    <Icon size={15} aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-secondary">{item.note}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <StudioCodeBox />
      </div>
    </section>
  );
}
