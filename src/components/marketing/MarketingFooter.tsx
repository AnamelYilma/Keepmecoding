import Link from 'next/link';
import BrandMark from '@/components/ui/BrandMark';
import styles from './landing.module.css';

const PROMISES = [
  { title: 'Make', href: '/challenges/create', text: 'Name the topic, the difficulty and the language, or write your own idea. Any AI chat can write the challenge.' },
  { title: 'Connect', href: '/mcp', text: 'Give Claude Code, Antigravity, Cursor or Codex a personal MCP key and it saves private challenges in your account.' },
  { title: 'Share', href: '/challenges?tab=mine', text: 'Keep it private, publish it to everyone, or invite people with a link that can expire.' },
  { title: 'Return', href: '/history', text: 'Your history keeps your results, and hard challenges come back for another try.' },
];

const FOOTER_LINKS = [
  { href: '/challenges', label: 'Challenges' },
  { href: '/mcp', label: 'MCP' },
  { href: '/prompt', label: 'Prompt' },
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/login', label: 'Log in' },
];

export default function MarketingFooter() {
  return (
    <footer className={styles.end}>
      <div className={styles.wrap}>
        <dl>
          {PROMISES.map(({ title, href, text }) => (
            <div key={title}>
              <dt className="kmc-display"><Link href={href}>{title}</Link></dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className={`kmc-display ${styles.closing}`} aria-hidden="true">Keep me coding</p>
        <div className={styles.foot}>
          <a href="#top"><BrandMark /></a>
          <nav aria-label="Footer navigation">
            {FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>{link.label}</Link>
            ))}
          </nav>
          <span>Code by hand.</span>
        </div>
      </div>
    </footer>
  );
}
