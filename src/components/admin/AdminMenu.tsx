'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  ['/admin', 'Overview'],
  ['/admin/activity', 'Activity'],
  ['/admin/challenges', 'Challenges'],
  ['/admin/users', 'Users'],
  ['/admin/reports', 'Reports'],
  ['/admin/log', 'Admin log'],
] as const;

export default function AdminMenu({ className }: { className: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className={className}>
      {LINKS.map(([href, label]) => {
        const active = href === '/admin' ? pathname === href : pathname.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
