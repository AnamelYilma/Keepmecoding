import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import ChallengeCreatorPage from './ChallengeCreatorPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Create a Challenge | Keep Me Coding',
  description: 'Turn a real coding problem or technique into a practice challenge.',
};

async function ChallengeCreatorContent() {
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/challenges/create');
    }
  }

  return <ChallengeCreatorPage />;
}

export default function ChallengeCreatorRoute() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <ChallengeCreatorContent />
    </Suspense>
  );
}
