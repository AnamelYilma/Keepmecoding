import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Same wording as the visibility choices in the challenge creator.
const VISIBILITY_MODES = [
  { title: 'Practice once', note: 'Opens in your browser tab only. It is not saved to your account or the library.' },
  { title: 'Private', note: 'Only you and the people you send an invite link to. They sign in to open it.' },
  { title: 'Public', note: 'Anyone with an account can find it in the library. The reference answer stays hidden from solvers.' },
];

export default function InvitesFeatureSection() {
  return (
    <section id="invites" className="scroll-mt-20 border-b border-border-subtle bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="max-w-2xl text-balance text-2xl font-semibold text-foreground sm:text-3xl">
          Share a drill with your team.
        </h2>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary">
          Creators see who started and who finished. They do not see the code a solver writes.
        </p>

        <dl className="mt-8 border-t border-border-subtle">
          {VISIBILITY_MODES.map((mode) => (
            <div key={mode.title} className="grid gap-1 border-b border-border-subtle py-4 md:grid-cols-[14rem_1fr] md:gap-6">
              <dt className="text-base font-medium text-foreground">{mode.title}</dt>
              <dd className="text-base leading-relaxed text-secondary">{mode.note}</dd>
            </div>
          ))}
        </dl>

        <Link
          href="/challenges/create"
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <span>Create a challenge to share</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
