import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import StudioPage from './StudioPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Keep Me Coding Studio',
  description: 'Generate, paste, and solve a deliberate coding challenge.',
};

async function StudioContent() {
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/studio');
    }
  }

  return <StudioPage />;
}

export default function StudioRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-canvas text-foreground flex items-center justify-center font-mono text-sm text-secondary">
          Loading workspace...
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
