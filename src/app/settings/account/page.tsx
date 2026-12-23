import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AccountSettingsPage from './AccountSettingsPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Account Settings | Keep Me Coding',
  description: 'Manage your display name, password, and account deletion.',
};

async function AccountSettingsContent() {
  let initialUser: { id: string; email?: string; name: string } | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/settings/account');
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

  return <AccountSettingsPage initialUser={initialUser} />;
}

export default function AccountSettingsRoute() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <AccountSettingsContent />
    </Suspense>
  );
}
