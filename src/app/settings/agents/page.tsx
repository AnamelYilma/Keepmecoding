import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AgentKeysPage from './AgentKeysPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/env';

export const metadata: Metadata = {
  title: 'AI agents | KeepCoding',
  description: 'Connect an AI agent to create practice challenges in your account.',
};

async function AgentKeysContent() {
  if (isSupabaseConfigured()) {
    const currentUser = await getServerUser();
    if (!currentUser) {
      redirect('/login?next=/settings/agents');
    }
  }

  const siteUrl = getSiteUrl();
  return <AgentKeysPage endpoint={`${siteUrl}/api/mcp`} />;
}

export default function AgentKeysRoute() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <AgentKeysContent />
    </Suspense>
  );
}
