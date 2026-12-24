import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AccountSettingsPage from './AccountSettingsPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';
import { safeReturnPath } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Account Settings | Keep Me Coding',
  description: 'Manage your display name, password, and account deletion.',
};

async function AccountSettingsContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const resolvedParams = await searchParams;
  const rawNext = Array.isArray(resolvedParams.next) ? resolvedParams.next[0] : resolvedParams.next;
  const returnTo = safeReturnPath(rawNext, '/settings/account');

  let initialUser: { id: string; email?: string; name: string } | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      const loginNext = returnTo
        ? `/settings/account?next=${encodeURIComponent(returnTo)}`
        : '/settings/account';
      redirect(`/login?next=${encodeURIComponent(loginNext)}`);
    }
    initialUser = {
      id: currentUser.id,
      email: currentUser.email,
      name:
        (currentUser.user_metadata?.full_name as string) ||
        currentUser.email?.split('@')[0] ||
        'Keep Me Coding developer',
    };
  }

  return <AccountSettingsPage initialUser={initialUser} returnTo={returnTo} />;
}

export default function AccountSettingsRoute({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <AccountSettingsContent searchParams={searchParams} />
    </Suspense>
  );
}
