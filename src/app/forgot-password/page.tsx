import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AuthFrame from '@/app/auth/AuthFrame';
import AuthForm from '@/app/auth/AuthForm';
import { getServerUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Reset your password | Keep Me Coding' };

async function ForgotPasswordContent() {
  const currentUser = await getServerUser();

  if (currentUser) {
    redirect('/challenges');
  }

  return (
    <AuthFrame mode="reset">
      <Suspense fallback={<p role="status" className="text-sm text-secondary">Loading the form…</p>}>
        <AuthForm mode="forgot" />
      </Suspense>
    </AuthFrame>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
