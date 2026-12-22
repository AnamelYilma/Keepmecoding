import Link from 'next/link';
import { ArrowRight, Globe, Lock, Timer } from 'lucide-react';

const VISIBILITY_MODES = [
  {
    icon: Timer,
    title: 'Temporary',
    note: 'One session in this browser tab.',
    featured: false,
  },
  {
    icon: Lock,
    title: 'Private + Invite',
    note: 'Share invite links with your team.',
    featured: true,
  },
  {
    icon: Globe,
    title: 'Public Library',
    note: 'Published to the KeepCoding catalog.',
    featured: false,
  },
];

export default function InvitesFeatureSection() {
  return (
    <section
      id="invites"
      className="scroll-mt-20 border-b border-border-subtle bg-canvas"
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <span className="block font-mono text-xs uppercase tracking-[0.16em] text-brand-primary">
              05 // VISIBILITY &amp; INVITES
            </span>
            <h2 className="text-balance text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Share drills without reading anyone&apos;s code.
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-secondary">
            Creators track starts and completions from activity records, while each solver&apos;s code stays strictly private.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {VISIBILITY_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <div
                key={mode.title}
                className="flex items-start gap-3 py-3"
              >
                <div className="mt-1 text-brand-primary">
                  <Icon size={15} aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className={mode.featured ? 'font-bold text-brand-primary' : 'font-bold'}>{mode.title}</h3>
                  <p className="text-sm text-secondary">{mode.note}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-1">
          <Link
            href="/challenges/create"
            className="inline-flex min-h-11 items-center gap-1.5 rounded font-mono text-xs font-semibold text-brand-primary transition-colors hover:text-brand-primary-hover focus-visible:outline-brand-primary focus-visible:outline-offset-4"
          >
            <span>Create or Invite</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
