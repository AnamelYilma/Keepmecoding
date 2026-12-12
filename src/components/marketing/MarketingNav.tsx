'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { signOutAction } from '@/app/auth/actions';
import { clearUserLocalData } from '@/lib/storage/clear-user-data';

interface MarketingNavProps {
  user?: { id: string; email?: string; name?: string } | null;
}

const NAV_ITEMS = [
  { href: '#how', label: 'Loop', isAnchor: true },
  { href: '#studio', label: 'Studio', isAnchor: true },
  { href: '#mcp', label: 'MCP', isAnchor: true },
  { href: '#tracks', label: 'Tracks', isAnchor: true },
  { href: '/about', label: 'Story', isAnchor: false },
];

export default function MarketingNav({ user: initialUser }: MarketingNavProps) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fetchedUser, setFetchedUser] = useState<MarketingNavProps['user']>(null);
  const [signedOut, setSignedOut] = useState(false);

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

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#090A0F]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg p-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          aria-label="KeepCoding home"
        >
          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg">
            <Image
              src="/logo2nd.png"
              alt="KeepCoding logo"
              width={32}
              height={32}
              priority
              className="h-full w-full object-contain"
            />
          </div>
          <span className="text-base font-bold tracking-tight text-[#F4F4F5]">
            KeepCoding
          </span>
        </Link>

        <nav className="hidden items-center gap-2 lg:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) =>
            item.isAnchor ? (
              <a
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 font-mono text-xs uppercase tracking-wider text-zinc-400 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 font-mono text-xs uppercase tracking-wider text-zinc-400 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {currentUser ? (
            <>
              <Link
                href="/challenges"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#88BDA4] px-4 py-2 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#9cd1b8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] sm:text-sm"
              >
                <span>Challenges</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="hidden min-h-[44px] items-center rounded-md px-2.5 py-2 text-sm font-medium text-zinc-400 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] lg:inline-flex"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden min-h-[44px] items-center rounded-md px-3 py-2 font-mono text-xs uppercase tracking-wider text-zinc-300 transition-colors hover:text-[#88BDA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] lg:inline-flex"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#88BDA4] px-4 py-2 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#9cd1b8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] sm:text-sm"
              >
                <span>Start</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/[0.12] bg-[#11131A] p-2 text-[#F4F4F5] transition-colors hover:border-[#88BDA4]/50 hover:text-[#88BDA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] lg:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-white/[0.08] bg-[#090A0F] px-4 py-4 lg:hidden">
          <div className="mx-auto max-w-6xl space-y-1">
            {NAV_ITEMS.map((item) =>
              item.isAnchor ? (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#F4F4F5] transition-colors hover:bg-[#11131A] hover:text-[#88BDA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#F4F4F5] transition-colors hover:bg-[#11131A] hover:text-[#88BDA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                >
                  {item.label}
                </Link>
              )
            )}
            <Link
              href="/challenges"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#F4F4F5] transition-colors hover:bg-[#11131A] hover:text-[#88BDA4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
            >
              60 Challenges
            </Link>
            <div className="mt-2 border-t border-white/[0.08] pt-3">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignOut();
                  }}
                  className="flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left font-mono text-xs uppercase tracking-wider text-zinc-400 transition-colors hover:bg-[#11131A] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                >
                  Log out
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 py-2 font-mono text-xs uppercase tracking-wider text-[#88BDA4] transition-colors hover:bg-[#11131A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                >
                  Log in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
