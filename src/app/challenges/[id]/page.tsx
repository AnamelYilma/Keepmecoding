import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import ChallengeDetailsPage from './ChallengeDetailsPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Challenge Details | KeepCoding',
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
        'KeepCoding developer',
    };
  }

  return <ChallengeDetailsPage id={id} initialUser={initialUser} />;
}

export default function ChallengeDetailsRoute({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090A0F]" />}>
      <ChallengeDetailsContent params={params} />
    </Suspense>
  );
}
