import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import ChallengeLibraryPage from './ChallengeLibraryPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Challenge Library | Keep Me Coding',
  description: 'Find, create, and practice coding challenges.',
};

async function ChallengeLibraryContent() {
  let initialUser: { id: string; email?: string; name: string } | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/challenges');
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

  return <ChallengeLibraryPage initialUser={initialUser} />;
}

export default function ChallengesRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-canvas text-secondary p-8 text-center text-sm">
          Loading library...
        </div>
      }
    >
      <ChallengeLibraryContent />
    </Suspense>
  );
}
