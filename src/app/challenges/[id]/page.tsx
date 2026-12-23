import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import ChallengeDetailsPage from './ChallengeDetailsPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Challenge Details | Keep Me Coding',
};

async function ChallengeDetailsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let initialUser: { id: string; email?: string; name: string } | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect(`/login?next=${encodeURIComponent(`/challenges/${id}`)}`);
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

  return <ChallengeDetailsPage id={id} initialUser={initialUser} />;
}

export default function ChallengeDetailsRoute({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div role="status" className="min-h-dvh bg-canvas p-8 text-center text-sm text-secondary">Loading challenge...</div>}>
      <ChallengeDetailsContent params={params} />
    </Suspense>
  );
}
