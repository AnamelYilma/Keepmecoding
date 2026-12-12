import { Suspense } from 'react';
import type { Metadata } from 'next';
import HistoryPage from './HistoryPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Practice History | KeepCoding',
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
          'KeepCoding developer',
      };
    }
  }

  return <HistoryPage initialUser={initialUser} />;
}

export default function HistoryRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-400 p-8 text-center text-sm">
          Loading practice history...
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
