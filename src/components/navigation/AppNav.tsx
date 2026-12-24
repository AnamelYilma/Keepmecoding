'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createSupabaseBrowserClient, hasSupabaseBrowserConfig } from '@/lib/supabase/client';
import BrandMark from '@/components/ui/BrandMark';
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
  const [isAdmin, setIsAdmin] = useState(false);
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
            name: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'Keep Me Coding developer',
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

  // Only decides whether to show the link. The server checks the role on every admin page and request.
  useEffect(() => {
    let active = true;
    createSupabaseBrowserClient()?.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (active) setIsAdmin(session?.user.app_metadata?.role === 'admin');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
  const isAgentsActive = pathname === '/mcp' || pathname === '/settings/agents';
  const isAccountActive = pathname === '/settings/account';
  const isAdminActive = pathname === '/admin' || pathname.startsWith('/admin/');
  const showAdmin = isAdmin && Boolean(currentUser);

  const mobileLinks = [
    ['/challenges', 'Library', isHomeActive],
    ['/challenges?tab=mine', 'Mine', isMineActive],
    ['/challenges/create', 'Create', isCreateActive],
    ['/history', 'History', isHistoryActive],
  ] as const;

  const linkClass =
    'inline-flex min-h-11 items-center whitespace-nowrap font-medium underline-offset-8 decoration-2 hover:underline aria-[current=page]:underline';
  const desktopLinks = [
    ['/challenges', 'Challenges', isHomeActive],
    ['/challenges?tab=mine', 'Mine', isMineActive],
    ['/history', 'History', isHistoryActive],
    ['/mcp', 'MCP', isAgentsActive],
    ...(showAdmin ? [['/admin', 'Admin', isAdminActive] as const] : []),
  ] as const;

  return (
    <header className="app-navigation kmc kmc-mint relative z-30 w-full">
      <div className="mx-auto flex min-h-18 max-w-[1600px] items-center gap-4 px-4 sm:px-6 lg:gap-8 lg:px-12">
        <Link href="/challenges" className="mr-auto inline-flex min-h-11 items-center">
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-8 text-base lg:flex" aria-label="Main navigation">
          {desktopLinks.map(([href, label, active]) => (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={linkClass}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-4 text-base lg:gap-8">
          {currentUser ? (
            <>
              <Link
                href="/settings/account"
                aria-current={isAccountActive ? 'page' : undefined}
                className={`${linkClass} max-sm:hidden`}
                title="Account settings"
              >
                <span className="max-w-[120px] truncate">{currentUser.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign out"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center"
                aria-label="Sign out"
              >
                <LogOut size={18} aria-hidden="true" />
              </button>
            </>
          ) : authResolved ? (
            <>
              <Link href="/login" className={linkClass}>Log in</Link>
              <Link href="/signup" className={linkClass}>Sign up</Link>
            </>
          ) : null}
          <Link
            href="/challenges/create"
            aria-current={isCreateActive ? 'page' : undefined}
            className="kmc-ink hidden min-h-12 items-center whitespace-nowrap px-6 font-semibold lg:inline-flex"
          >
            Create challenge
          </Link>
        </div>
      </div>

      <nav
        aria-label="Practice navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-[#3f3f46] bg-[#09090b] pb-[env(safe-area-inset-bottom)] text-sm text-[#f4f4f5] lg:hidden"
      >
        {mobileLinks.map(([href, label, active]) => (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}
            className="inline-flex min-h-16 items-center justify-center px-2 underline-offset-8 decoration-2 aria-[current=page]:underline">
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
          <summary className="flex min-h-16 cursor-pointer items-center justify-center px-2">
            {isAdminActive ? 'Admin' : isAgentsActive ? 'MCP' : isAccountActive ? 'Account' : 'More'}
          </summary>
          <div className="absolute bottom-full right-0 z-10 w-40 border border-[#85858f] bg-[#161619] p-1">
            <Link className="flex items-center px-3 hover:bg-[#1c1c20]" onClick={closeMore} href="/mcp" aria-current={isAgentsActive ? 'page' : undefined}>MCP</Link>
            <Link className="flex items-center px-3 hover:bg-[#1c1c20]" onClick={closeMore} href="/settings/account" aria-current={isAccountActive ? 'page' : undefined}>Account</Link>
            {showAdmin && (
              <Link className="flex items-center px-3 hover:bg-[#1c1c20]" onClick={closeMore} href="/admin" aria-current={isAdminActive ? 'page' : undefined}>Admin</Link>
            )}
          </div>
        </details>
      </nav>
    </header>
  );
}

export default function AppNav(props: AppNavProps) {
  return (
    <Suspense fallback={<header className="kmc-mint min-h-18 w-full" />}>
      <AppNavInner {...props} />
    </Suspense>
  );
}
