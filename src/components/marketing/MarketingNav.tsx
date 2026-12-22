'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { signOutAction } from '@/app/auth/actions';
import { clearUserLocalData } from '@/lib/storage/clear-user-data';

interface MarketingNavProps {
  drillCount: number;
  user?: { id: string; email?: string; name?: string } | null;
}

const NAV_ITEMS = [
  { href: '#how', label: 'Loop', isAnchor: true },
  { href: '#studio', label: 'Studio', isAnchor: true },
  { href: '#mcp', label: 'MCP', isAnchor: true },
  { href: '#tracks', label: 'Tracks', isAnchor: true },
  { href: '/about', label: 'Story', isAnchor: false },
];

export default function MarketingNav({ user: initialUser, drillCount }: MarketingNavProps) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fetchedUser, setFetchedUser] = useState<MarketingNavProps['user']>(null);
  const [signedOut, setSignedOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const currentUser = signedOut
    ? null
    : initialUser !== undefined
      ? initialUser
      : fetchedUser;

  useEffect(() => {
    if (initialUser !== undefined) {
      return;
    }
    let active = true;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return;
    }
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!active) return;
        if (user) {
          setFetchedUser({
            id: user.id,
            email: user.email,
            name: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'KeepCoding developer',
          });
        } else {
          setFetchedUser(null);
        }
      })
      .catch(() => {
        if (active) setFetchedUser(null);
      });
    return () => {
      active = false;
    };
  }, [initialUser]);

  // Escape or a click outside closes the phone menu. Escape returns focus to the menu button.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return;
      setMobileMenuOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileMenuOpen]);

  async function handleSignOut() {
    clearUserLocalData();
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      setSignedOut(true);
      setFetchedUser(null);
      await signOutAction();
    } catch {
      router.push('/');
    }
  }

  // No display value here, so callers choose inline-flex or hidden lg:inline-flex.
  const linkBase =
    'min-h-[44px] items-center rounded-md px-3 font-mono text-xs uppercase tracking-wider text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';
  const menuLinkClass =
    'flex min-h-[44px] items-center rounded-md px-3 font-mono text-sm uppercase tracking-wider text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';
  const primaryClass =
    'inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-3 sm:px-4 text-sm font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2 rounded-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          aria-label="KeepCoding home"
        >
          <Image src="/logo2nd.png" alt="" width={32} height={32} priority className="size-8 object-contain" />
          <span className="text-base font-bold tracking-tight text-foreground">KeepCoding</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) =>
            item.isAnchor ? (
              <a key={item.href} href={item.href} className={`inline-flex ${linkBase}`}>
                {item.label}
              </a>
            ) : (
              <Link key={item.href} href={item.href} className={`inline-flex ${linkBase}`}>
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-2">
          {currentUser ? (
            <>
              <Link href="/challenges" className={primaryClass}>
                <span>Challenges</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <button type="button" onClick={handleSignOut} className={`hidden lg:inline-flex ${linkBase}`}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={`hidden lg:inline-flex ${linkBase}`}>
                Log in
              </Link>
              <Link href="/signup" className={primaryClass}>
                Start
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary lg:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="marketing-mobile-menu"
          >
            {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          ref={menuRef}
          id="marketing-mobile-menu"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border-subtle bg-canvas px-4 py-3 lg:hidden"
        >
          <nav className="mx-auto max-w-6xl" aria-label="Menu">
            {NAV_ITEMS.map((item) =>
              item.isAnchor ? (
                <a key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={menuLinkClass}>
                  {item.label}
                </a>
              ) : (
                <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={menuLinkClass}>
                  {item.label}
                </Link>
              )
            )}
            <Link href="/challenges" onClick={() => setMobileMenuOpen(false)} className={menuLinkClass}>
              {drillCount} Challenges
            </Link>
            <div className="mt-2 border-t border-border-subtle pt-2">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignOut();
                  }}
                  className={`${menuLinkClass} w-full text-left`}
                >
                  Log out
                </button>
              ) : (
                <Link href="/login" onClick={() => setMobileMenuOpen(false)} className={menuLinkClass}>
                  Log in
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
