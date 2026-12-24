import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import ChallengeCreatorPage from './ChallengeCreatorPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Create a Challenge | Keep Me Coding',
  description: 'Turn a real coding problem or technique into a practice challenge.',
};

async function ChallengeCreatorContent({
  searchParams,
}: {
  searchParams: Promise<{ method?: string | string[]; keySaved?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawMethod = Array.isArray(params.method) ? params.method[0] : params.method;
  const rawKeySaved = Array.isArray(params.keySaved) ? params.keySaved[0] : params.keySaved;
  const initialMethod = rawMethod === 'ai' ? 'ai' : rawMethod === 'manual' ? 'manual' : null;
  const keySaved = rawKeySaved === '1';

  let userId: string | null = null;
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      const next = initialMethod ? `/challenges/create?method=${initialMethod}` : '/challenges/create';
      redirect(`/login?next=${encodeURIComponent(next)}`);
    }
    userId = currentUser.id;
  }

  return <ChallengeCreatorPage userId={userId} initialMethod={initialMethod} keySaved={keySaved} />;
}

export default function ChallengeCreatorRoute({
  searchParams,
}: {
  searchParams: Promise<{ method?: string | string[]; keySaved?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <ChallengeCreatorContent searchParams={searchParams} />
    </Suspense>
  );
}
