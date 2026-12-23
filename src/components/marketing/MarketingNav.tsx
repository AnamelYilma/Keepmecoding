'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import BrandMark from '@/components/ui/BrandMark';
import { signOutAction } from '@/app/auth/actions';
import { clearUserLocalData } from '@/lib/storage/clear-user-data';

interface MarketingNavProps {
  drillCount: number;
  user?: { id: string; email?: string; name?: string } | null;
}

const NAV_ITEMS = [
  { href: '#how', label: 'How it works', isAnchor: true },
  { href: '#work', label: 'First bug', isAnchor: true },
  { href: '#judge', label: 'The judge', isAnchor: true },
  { href: '#stack', label: 'Languages', isAnchor: true },
  { href: '#mcp', label: 'MCP', isAnchor: true },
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
            name: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'Keep Me Coding developer',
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
  const linkBase = 'min-h-[44px] items-center px-3 font-medium underline-offset-8 decoration-2 hover:underline';
  const menuLinkClass = 'flex min-h-[44px] items-center font-medium underline-offset-8 hover:underline';
  const primaryClass = 'kmc-ink inline-flex min-h-[44px] items-center px-4 font-semibold sm:px-5';

  return (
    <header className="kmc-mint absolute inset-x-0 top-0 z-40 w-full bg-transparent text-[18px]">
      <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between gap-3 px-[clamp(16px,3.4vw,48px)] lg:min-h-20">
        <Link href="/" className="inline-flex min-h-[44px] items-center">
          <BrandMark />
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
              </Link>
            </>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center cursor-pointer lg:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="marketing-mobile-menu"
          >
            {mobileMenuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          ref={menuRef}
          id="marketing-mobile-menu"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto bg-[#09090b] px-4 py-3 text-[#f4f4f5] lg:hidden"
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
            <div className="mt-2 border-t border-[#3f3f46] pt-2">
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
