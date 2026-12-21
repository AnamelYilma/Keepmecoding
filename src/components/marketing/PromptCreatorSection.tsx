import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const LEVEL_CURVE = [
  { range: 'Levels 1 to 2', band: 'Starter', scope: 'One function, 5 to 15 lines' },
  { range: 'Levels 3 to 5', band: 'Core', scope: '2 to 3 functions with edge checks' },
  { range: 'Levels 6 to 8', band: 'Advanced', scope: '4 to 5 parts across several files' },
  { range: 'Levels 9 to 12', band: 'Expert', scope: '6 to 8 tasks with production rules' },
];

const linkClass =
  'inline-flex min-h-[44px] items-center gap-1.5 text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

export default function PromptCreatorSection() {
  return (
    <section id="prompt-wizard" className="scroll-mt-20 border-b border-border-subtle bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-balance text-2xl font-semibold text-foreground sm:text-3xl">
            Make a new drill with any AI chat.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-secondary">
            Copy a prompt, send it to your AI and paste the reply. The AI writes the task and the tests. You write the
            answer.
          </p>
          <div className="mt-4 flex flex-col items-start">
            <Link href="/prompt" className={linkClass}>
              <span>Open the prompt builder</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/challenges/create" className={linkClass}>
              <span>Create and share a challenge</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <table className="w-full text-left text-sm">
          <caption className="sr-only">How drill size grows with level</caption>
          <thead>
            <tr className="border-b border-border-subtle text-secondary">
              <th scope="col" className="py-2 pr-4 font-normal">Level</th>
              <th scope="col" className="py-2 font-normal">Size of the drill</th>
            </tr>
          </thead>
          <tbody>
            {LEVEL_CURVE.map((tier) => (
              <tr key={tier.band} className="border-b border-border-subtle">
                <th scope="row" className="py-3 pr-4 align-top font-normal">
                  <span className="block text-foreground">{tier.band}</span>
                  <span className="block font-mono text-secondary tabular-nums">{tier.range}</span>
                </th>
                <td className="py-3 align-top text-foreground">{tier.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
