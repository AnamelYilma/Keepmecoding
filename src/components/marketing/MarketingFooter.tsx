import Link from 'next/link';
import Image from 'next/image';
import { ArrowUp } from 'lucide-react';

const FOOTER_LINKS = [
  { href: '/challenges', label: 'Challenges' },
  { href: '/prompt', label: 'Prompt' },
  { href: '/settings/agents', label: 'MCP' },
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/login', label: 'Log in' },
];

const linkClass =
  'inline-flex min-h-[44px] items-center font-mono text-xs text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

export default function MarketingFooter() {
  return (
    <footer className="bg-canvas py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:px-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label="KeepCoding home"
          >
            <Image src="/logo2nd.png" alt="" width={28} height={28} loading="eager" className="size-7 object-contain" />
            <span className="text-sm font-semibold text-foreground">KeepCoding</span>
          </Link>
          <span className="font-mono text-xs text-secondary">&copy; 2026</span>
        </div>

        <nav className="flex flex-wrap items-center gap-x-5" aria-label="Footer navigation">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          <a href="#top" className={`${linkClass} gap-1`}>
            <span>Top</span>
            <ArrowUp size={14} aria-hidden="true" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
