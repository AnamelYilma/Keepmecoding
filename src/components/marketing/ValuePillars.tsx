import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Each step links to the place where that step happens.
const STEPS = [
  {
    title: 'Pick a drill',
    note: 'Choose one of the 60 built-in drills, or make your own with any AI chat.',
    href: '/challenges',
    cta: 'Open the library',
  },
  {
    title: 'Write the code yourself',
    note: 'The task, types and tests are locked. You edit the solution files, with no AI suggestions.',
    href: '/prompt',
    cta: 'Make a drill with your AI',
  },
  {
    title: 'Check your work',
    note: 'Run the tests, then submit for feedback. After you pass, you can read the reference solution.',
    href: '#studio',
    cta: 'See the editor preview',
  },
];

export default function ValuePillars() {
  return (
    <section id="how" className="scroll-mt-20 border-b border-border-subtle bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">How a practice session works</h2>
        <ol className="mt-8 border-t border-border-subtle">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="grid gap-2 border-b border-border-subtle py-5 md:grid-cols-[3rem_14rem_1fr_auto] md:items-baseline md:gap-6"
            >
              <span className="font-mono text-sm text-secondary tabular-nums" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="text-lg font-medium text-foreground">{step.title}</h3>
              <p className="text-base leading-relaxed text-secondary">{step.note}</p>
              <Link
                href={step.href}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-sm text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:self-auto"
              >
                <span>{step.cta}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
