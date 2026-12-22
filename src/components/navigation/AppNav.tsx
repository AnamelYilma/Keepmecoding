'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut, Plus, User } from 'lucide-react';
import { createSupabaseBrowserClient, hasSupabaseBrowserConfig } from '@/lib/supabase/client';
import { signOutAction } from '@/app/auth/actions';
import { clearUserLocalData } from '@/lib/storage/clear-user-data';

interface AppNavProps {
  user?: { id: string; email?: string; name: string } | null;
}

function AppNavInner({ user: initialUser }: AppNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [clientUser, setClientUser] = useState<AppNavProps['user']>(undefined);
  const [signedOutUserId, setSignedOutUserId] = useState<string | null>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const closeMore = () => {
    if (moreRef.current) moreRef.current.open = false;
  };
  const currentTab = searchParams.get('tab');

  const candidateUser = initialUser !== undefined ? initialUser : (clientUser ?? null);
  const authResolved =
    initialUser !== undefined ||
    clientUser !== undefined ||
    signedOutUserId !== null ||
    !hasSupabaseBrowserConfig();
  const currentUser = candidateUser && signedOutUserId === candidateUser.id ? null : candidateUser;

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
          setClientUser({
            id: user.id,
            email: user.email,
            name: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'KeepCoding developer',
          });
        } else {
          setClientUser(null);
        }
      })
      .catch(() => {
        if (active) setClientUser(null);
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
      if (currentUser) setSignedOutUserId(currentUser.id);
      setClientUser(null);
      await signOutAction();
    } catch {
      router.push('/');
    }
  }

  const isHomeActive = pathname === '/challenges' && currentTab !== 'mine';
  const isMineActive = pathname === '/challenges' && currentTab === 'mine';
  const isCreateActive = pathname === '/challenges/create';
  const isHistoryActive = pathname === '/history';
  const isAgentsActive = pathname === '/settings/agents';
  const isAccountActive = pathname === '/settings/account';

  const mobileLinks = [
    ['/challenges', 'Library', isHomeActive],
    ['/challenges?tab=mine', 'Mine', isMineActive],
    ['/challenges/create', 'Create', isCreateActive],
    ['/history', 'History', isHistoryActive],
  ] as const;

  return (
    <header className="app-navigation sticky top-0 z-30 w-full border-b border-border-subtle bg-canvas">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand / Logo */}
        <div className="flex items-center gap-6">
          <Link
            href="/challenges"
            className="flex items-center gap-2 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary rounded-md p-1"
            aria-label="KeepCoding home"
          >
            <div className="relative h-7 w-7 overflow-hidden rounded-lg">
              <Image
                src="/logo2nd.png"
                alt="KeepCoding logo"
                width={28}
                height={28}
                className="h-full w-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-foreground">KeepCoding</span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            <Link
              href="/challenges"
              aria-current={isHomeActive ? 'page' : undefined}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                isHomeActive
                  ? 'bg-selected text-foreground underline underline-offset-4'
                  : 'text-secondary hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              Library
            </Link>

            <Link
              href="/challenges?tab=mine"
              aria-current={isMineActive ? 'page' : undefined}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                isMineActive
                  ? 'bg-selected text-foreground underline underline-offset-4'
                  : 'text-secondary hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              My challenges
            </Link>

            <Link
              href="/history"
              aria-current={isHistoryActive ? 'page' : undefined}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                isHistoryActive
                  ? 'bg-selected text-foreground underline underline-offset-4'
                  : 'text-secondary hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              History
            </Link>

            <Link
              href="/settings/agents"
              aria-current={isAgentsActive ? 'page' : undefined}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                isAgentsActive
                  ? 'bg-selected text-foreground underline underline-offset-4'
                  : 'text-secondary hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              AI agents
            </Link>
          </nav>
        </div>

        {/* Right side: User profile & Actions */}
        <div className="flex items-center gap-3">
          {pathname !== '/challenges' && (
            <Link
              href="/challenges/create"
              aria-current={isCreateActive ? "page" : undefined}
              className="hidden items-center gap-1 rounded-lg bg-brand-primary px-3 py-2 text-xs font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary lg:inline-flex"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Create challenge</span>
            </Link>
          )}

          {currentUser ? (
            <div className="flex items-center gap-2">
              <Link
                href="/settings/account"
                className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary ${
                  isAccountActive
                    ? 'border-control bg-selected text-foreground'
                    : 'border-border-subtle bg-surface text-foreground hover:border-control hover:text-foreground'
                }`}
                title="Account settings"
              >
                <User size={13} className="text-secondary" aria-hidden="true" />
                <span className="max-w-[120px] truncate font-medium text-foreground">{currentUser.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface p-1 text-secondary hover:border-control hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary"
                aria-label="Sign out"
              >
                <LogOut size={14} aria-hidden="true" />
              </button>
            </div>
          ) : authResolved ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-foreground hover:border-control hover:text-foreground"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center rounded-lg bg-foreground px-3 py-2 text-xs font-semibold text-brand-primary-foreground hover:bg-secondary"
              >
                Sign up
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      <nav aria-label="Practice navigation" className="flex justify-around border-t border-border-subtle text-xs lg:hidden">
        {mobileLinks.filter(([href]) => pathname !== '/challenges' || href !== '/challenges/create').map(([href, label, active]) => (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}
            className="inline-flex items-center justify-center px-2 text-secondary hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:underline underline-offset-4">
            {label}
          </Link>
        ))}
        <details
          ref={moreRef}
          className="relative"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}
        >
          <summary className="flex items-center justify-center px-2 cursor-pointer">
            {isAgentsActive ? 'AI agents' : isAccountActive ? 'Account' : 'More'}
          </summary>
          <div className="absolute right-0 top-full z-10 w-40 rounded-lg border border-control bg-surface-elevated p-1">
            <Link className="flex items-center px-3 hover:bg-surface-hover" onClick={closeMore} href="/settings/agents" aria-current={isAgentsActive ? 'page' : undefined}>AI agents</Link>
            <Link className="flex items-center px-3 hover:bg-surface-hover" onClick={closeMore} href="/settings/account" aria-current={isAccountActive ? 'page' : undefined}>Account</Link>
          </div>
        </details>
      </nav>
    </header>
  );
}

export default function AppNav(props: AppNavProps) {
  return (
    <Suspense fallback={
      <header className="sticky top-0 z-30 h-14 w-full border-b border-border-subtle bg-canvas" />
    }>
      <AppNavInner {...props} />
    </Suspense>
  );
}
