import { Suspense } from 'react';
import type { Metadata } from 'next';
import HistoryPage from './HistoryPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Practice History | Keep Me Coding',
  description: 'Review your completed practice sessions, pass rate, and language progress.',
};

async function HistoryContent() {
  let initialUser: { id: string; email?: string; name: string } | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (currentUser) {
      initialUser = {
        id: currentUser.id,
        email: currentUser.email,
        name:
          (currentUser.user_metadata?.full_name as string) ||
          currentUser.email?.split('@')[0] ||
          'Keep Me Coding developer',
      };
    }
  }

  return <HistoryPage initialUser={initialUser} />;
}

export default function HistoryRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-canvas text-secondary p-8 text-center text-sm">
          Loading practice history...
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
