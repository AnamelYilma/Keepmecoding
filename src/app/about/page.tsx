import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About KeepCoding | Preserving Developer Intuition in the Age of AI',
  description:
    'The story behind KeepCoding: a quiet place to practice, where developers write real code by hand with no AI suggestions in the editor.',
  keywords: [
    'deliberate coding practice',
    'developer intuition',
    'coding practice without AI',
    'programming muscle memory',
    'software engineering craft',
    'KeepCoding about',
  ],
  openGraph: {
    title: 'About KeepCoding | Preserving Developer Intuition in the Age of AI',
    description:
      'Why we built KeepCoding: when AI writes all our code, how do we keep our engineering intuition sharp?',
    url: 'https://keepmecoding.ethiodeploy.app/about',
    type: 'article',
  },
};

const STORIES = [
  {
    title: 'When typing stops, intuition fades',
    paragraphs: [
      'Every developer remembers the feeling of flow: sitting with an empty editor, working through a boundary condition, holding a mental graph in your head, and feeling the pieces lock into place.',
      'In the last two years, coding changed completely. We tab-complete entire functions. We ask chatbots to write our loops. We copy solutions without ever feeling the resistance of the problem.',
      'At first, it feels like a superpower. But after months of tab-completion, a strange fog settles in. When a production bug strikes at 2 AM, or an interviewer asks for a clean algorithm on a blank screen, our fingers freeze.',
    ],
  },
  {
    title: 'You cannot learn piano by watching an autoplayer',
    paragraphs: [
      'Imagine a pianist who buys a player piano that plays songs automatically. The songs sound beautiful. But if the pianist never touches the keys, their fingers lose their strength. Their timing dulls.',
      'Software engineering is no different. Code is not just text; it is a habit of mind and hands. You understand edge cases because you lived through off-by-one errors. You understand race conditions because you spent hours untangling them.',
      'When an AI writes every line, you skip the practice that builds that instinct.',
    ],
  },
  {
    title: 'A quiet space where your hands do the work',
    paragraphs: [
      'We did not build KeepCoding to fight against AI. AI is here to stay, and it is a useful tool. We built KeepCoding to protect the human developer.',
      'Think of KeepCoding as a gym. You do not bring a crane to the gym to lift the weights for you; the whole point is to feel the weight yourself.',
      'In the KeepCoding editor there are no AI suggestions and no video lectures. There are real production tasks: token expiry, cache eviction, rate limiters and idempotency locks. You read the task, write the solution yourself, and run the tests.',
    ],
  },
];

const footerLinkClass =
  'inline-flex min-h-[44px] items-center text-sm text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

export default function AboutPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas font-sans text-foreground">
      <header className="border-b border-border-subtle bg-canvas">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label="KeepCoding home"
          >
            <Image src="/logo2nd.png" alt="" width={28} height={28} priority className="h-7 w-7 object-contain" />
            <span className="text-base font-semibold text-foreground">KeepCoding</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-4" aria-label="About page">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Home</span>
            </Link>
            <Link
              href="/challenges"
              className="inline-flex min-h-[44px] items-center px-2 text-sm text-foreground transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Challenges
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 md:py-20">
        <h1 className="text-balance text-3xl font-semibold leading-tight text-foreground sm:text-4xl lg:text-5xl">
          Why we built KeepCoding
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-secondary">
          AI tools write code faster than ever. As machines type for us, we noticed something quiet happening to ourselves
          and to other engineers.
        </p>

        <div className="mt-12 border-t border-border-subtle">
          {STORIES.map((story) => (
            <article key={story.title} className="border-b border-border-subtle py-8">
              <h2 className="text-xl font-semibold text-foreground sm:text-2xl">{story.title}</h2>
              <div className="mt-3 space-y-3 text-base leading-relaxed text-secondary">
                {story.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </div>

        <section className="mt-12" aria-labelledby="about-start">
          <h2 id="about-start" className="text-2xl font-semibold text-foreground">
            Keep your coding instincts sharp
          </h2>
          <p className="mt-2 text-base text-secondary">Pick a track, open a drill, and write the code by hand.</p>
          <Link
            href="/challenges"
            className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-md bg-brand-primary px-6 text-base font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <span>Explore challenges</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-canvas py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
          <span className="text-sm text-secondary">&copy; 2026 KeepCoding</span>
          <nav className="flex flex-wrap items-center gap-x-5" aria-label="Footer navigation">
            <Link href="/" className={footerLinkClass}>Home</Link>
            <Link href="/challenges" className={footerLinkClass}>Challenges</Link>
            <Link href="/privacy" className={footerLinkClass}>Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
