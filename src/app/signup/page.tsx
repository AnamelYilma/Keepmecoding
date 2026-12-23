import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AuthFrame from '@/app/auth/AuthFrame';
import AuthForm from '@/app/auth/AuthForm';
import { getServerUser } from '@/lib/supabase/server';
import { safeDestination } from '@/lib/utils';

export const metadata: Metadata = { title: 'Create your account | Keep Me Coding' };

async function SignUpContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const currentUser = await getServerUser();

  if (currentUser) {
    const { next } = await searchParams;
    redirect(safeDestination(next ?? null));
  }

  return (
    <AuthFrame mode="signup">
      <Suspense fallback={<p role="status" className="text-sm text-secondary">Loading the form…</p>}>
        <AuthForm mode="signup" />
      </Suspense>
    </AuthFrame>
  );
}

export default function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  );
}
