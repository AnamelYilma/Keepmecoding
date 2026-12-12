'use client';

import { Suspense, useEffect, useState } from 'react';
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

  return (
    <header className="sticky top-0 z-30 w-full border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand / Logo */}
        <div className="flex items-center gap-6">
          <Link
            href="/challenges"
            className="flex items-center gap-2.5 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-md p-1"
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
              <span className="text-sm font-semibold tracking-tight text-zinc-100">KeepCoding</span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            <Link
              href="/challenges"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isHomeActive
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              Home
            </Link>

            <Link
              href="/challenges?tab=mine"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isMineActive
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              My Challenges
            </Link>

            <Link
              href="/challenges/create"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isCreateActive
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              Create
            </Link>

            <Link
              href="/history"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isHistoryActive
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              History
            </Link>

            <Link
              href="/settings/agents"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isAgentsActive
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              AI agents
            </Link>
          </nav>
        </div>

        {/* Right side: User profile & Actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/challenges/create"
            className="hidden items-center gap-1.5 rounded-lg bg-[#88BDA4] px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-[#9cd1b8] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 sm:inline-flex"
          >
            <Plus size={14} aria-hidden="true" />
            <span>Create challenge</span>
          </Link>

          {currentUser ? (
            <div className="flex items-center gap-2">
              <Link
                href="/settings/account"
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 ${
                  isAccountActive
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
                title="Account settings"
              >
                <User size={13} className="text-zinc-500" aria-hidden="true" />
                <span className="max-w-[120px] truncate font-medium text-zinc-200">{currentUser.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
                aria-label="Sign out"
              >
                <LogOut size={14} aria-hidden="true" />
              </button>
            </div>
          ) : authResolved ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white"
              >
                Sign up
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      {/* Mobile navigation row */}
      <div className="flex border-t border-zinc-800/80 px-4 py-2 sm:hidden justify-around text-xs">
        <Link
          href="/challenges"
          className={`px-2 py-1 ${isHomeActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          Home
        </Link>
        <Link
          href="/challenges?tab=mine"
          className={`px-2 py-1 ${isMineActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          My Challenges
        </Link>
        <Link
          href="/challenges/create"
          className={`px-2 py-1 ${isCreateActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          Create
        </Link>
        <Link
          href="/history"
          className={`px-2 py-1 ${isHistoryActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          History
        </Link>
        <Link
          href="/settings/agents"
          className={`px-2 py-1 ${isAgentsActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          AI agents
        </Link>
        <Link
          href="/settings/account"
          className={`px-2 py-1 ${isAccountActive ? 'text-zinc-100 font-semibold' : 'text-zinc-400'}`}
        >
          Account
        </Link>
      </div>
    </header>
  );
}

export default function AppNav(props: AppNavProps) {
  return (
    <Suspense fallback={
      <header className="sticky top-0 z-30 h-14 w-full border-b border-zinc-800 bg-zinc-950/90" />
    }>
      <AppNavInner {...props} />
    </Suspense>
  );
}
