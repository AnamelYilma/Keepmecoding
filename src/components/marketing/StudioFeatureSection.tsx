import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import StudioCodeBox from './StudioCodeBox';

const STUDIO_SPECS = [
  { title: 'Locked files', note: 'Types and test fixtures are read-only. You edit the solution file.' },
  { title: 'No AI suggestions', note: 'The editor has bracket and word completion, but no AI ghost text.' },
  { title: 'Feedback from the judge', note: 'Submit to get a verdict and notes on the checks that failed.' },
  { title: 'Reference after you pass', note: 'The reference solution stays hidden until you pass the drill or choose to give up.' },
];

export default function StudioFeatureSection() {
  return (
    <section id="studio" className="scroll-mt-20 border-b border-border-subtle bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-2xl">
          <h2 className="text-balance text-2xl font-semibold text-foreground sm:text-3xl">
            Read the task. Write the fix. Run the tests.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-secondary">
            Try it below: switch the language, then compare the starter code with a hand-written fix.
          </p>
        </div>

        <StudioCodeBox />

        <dl className="mt-10 grid gap-x-10 border-t border-border-subtle md:grid-cols-2">
          {STUDIO_SPECS.map((item) => (
            <div key={item.title} className="border-b border-border-subtle py-4">
              <dt className="text-base font-medium text-foreground">{item.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-secondary">{item.note}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 text-sm text-secondary">
          <Link
            href="/studio?builtin=ts-l1-expiry-guard"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span>Open the sample drill in the editor</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <span className="block">You will be asked to sign in first.</span>
        </p>
      </div>
    </section>
  );
}
