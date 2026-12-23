import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthFrame from '@/app/auth/AuthFrame';
import AuthForm from '@/app/auth/AuthForm';

export const metadata: Metadata = { title: 'Send a new confirmation email | Keep Me Coding' };

export default function ResendConfirmationPage() {
  return (
    <AuthFrame mode="reset">
      <Suspense fallback={<p role="status" className="text-sm text-secondary">Loading the form…</p>}>
        <AuthForm mode="resend" />
      </Suspense>
    </AuthFrame>
  );
}
