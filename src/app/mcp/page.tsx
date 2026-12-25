import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import McpPage from './McpPage';
import { getServerUser, isSupabaseConfigured } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/env';

export const metadata: Metadata = {
  title: 'MCP | Keep Me Coding',
  description:
    'Connect Claude Code, Antigravity, Cursor, Codex, or another MCP client to create private coding challenges in your Keep Me Coding account.',
};

async function McpContent() {
  await connection();
  const configured = isSupabaseConfigured();
  const currentUser = configured ? await getServerUser() : null;
  const siteUrl = getSiteUrl();

  const initialUser = currentUser
    ? {
        id: currentUser.id,
        email: currentUser.email,
        name:
          (currentUser.user_metadata?.full_name as string) ||
          currentUser.email?.split('@')[0] ||
          'Keep Me Coding developer',
      }
    : null;

  return (
    <McpPage
      endpoint={`${siteUrl}/api/mcp`}
      initialUser={initialUser}
      supabaseConfigured={configured}
    />
  );
}

export default function McpRoute() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading MCP guide" />}>
      <McpContent />
    </Suspense>
  );
}
