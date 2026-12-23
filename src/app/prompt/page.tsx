import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PromptWizardPage } from './PromptWizardPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Challenge Prompt Generator | Keep Me Coding',
  description: 'Configure and copy structured prompts to your external AI, then paste your challenge into Keep Me Coding.',
};

async function PromptContent() {
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/prompt');
    }
  }

  return <PromptWizardPage />;
}

export default function PromptRoute() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <PromptContent />
    </Suspense>
  );
}
