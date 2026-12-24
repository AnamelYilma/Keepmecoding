'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const PING_EVERY_MS = 10 * 60_000;

/** Tells the server that someone is on the site. Sends no page address, only whether it is the landing page. */
export default function VisitTracker() {
  const pathname = usePathname();
  // One ping per area, so signing in and moving from the site to the app is seen at once.
  const area = pathname === '/'
    ? 'landing'
    : /^\/(challenges|studio|prompt|history|settings|admin)(\/|$)/.test(pathname) ? 'app' : 'site';

  useEffect(() => {
    function ping() {
      if (document.visibilityState !== 'visible') return;
      const key = `visit_ping:${area}`;
      try {
        if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < PING_EVERY_MS - 1_000) return;
        sessionStorage.setItem(key, String(Date.now()));
      } catch {
        // Storage is blocked: the server still joins pings within 30 minutes into one visit.
      }
      void fetch('/api/visit', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ landing: area === 'landing' }),
      }).catch(() => {});
    }
    ping();
    const timer = window.setInterval(ping, PING_EVERY_MS);
    document.addEventListener('visibilitychange', ping);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', ping);
    };
  }, [area]);

  return null;
}
