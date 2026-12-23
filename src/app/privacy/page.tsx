import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy | Keep Me Coding',
  description: 'How Keep Me Coding handles challenge activity and submitted code.',
};

const SECTIONS = [
  {
    title: 'Information Keep Me Coding stores',
    paragraphs: [
      'When you create an account, Keep Me Coding uses your email and the profile details you provide, such as your name, developer role, and experience level. Challenge records and attempt activity are stored in the connected Supabase project.',
      'Practice history is kept in your browser. When you are signed in, it is also saved to your account.',
    ],
  },
  {
    title: 'Challenge activity',
    paragraphs: [
      'When you start a challenge, Keep Me Coding records your account and the start time. The creator can see your account name and whether you tried or completed the challenge. Keep Me Coding does not share your submitted code or solution with the challenge creator.',
      'Private challenges are visible only to their creator and the people the creator invites. Public challenges can be found and practiced by other Keep Me Coding users. A public challenge includes its task and starter files. Its reference solution and source links are shown to a solver after a passing submission.',
    ],
  },
  {
    title: 'Code and evaluation',
    paragraphs: [
      'Your code is sent to the Keep Me Coding server-side judge when you submit it for evaluation. Depending on the server configuration, the judge may send the submission to an external AI evaluation provider. Challenge authors cannot access your workspace code through challenge activity records.',
    ],
  },
  {
    title: 'Questions',
    paragraphs: ['For questions about account or challenge data, contact the Keep Me Coding project maintainer.'],
  },
];

export default function PrivacyPage() {
  return (
    <main className="kmc min-h-dvh overflow-x-clip bg-canvas px-4 pb-12 font-sans text-foreground sm:px-6">
      <article className="mx-auto max-w-3xl">
        <header className="kmc-mint kmc-band">
          {/* People reach this page from sign-up, sign-in and the site footer, so it returns home. */}
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Keep Me Coding home</span>
          </Link>
          <h1 className="mt-4">Privacy policy</h1>
          <p className="mt-2 text-sm text-secondary">Updated December 21, 2026</p>
        </header>
        {SECTIONS.map((section) => (
          <section key={section.title} className="mt-8 space-y-3">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="text-base leading-relaxed text-secondary">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
