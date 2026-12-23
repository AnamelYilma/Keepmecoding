import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthFrame from '@/app/auth/AuthFrame';
import AuthForm from '@/app/auth/AuthForm';

export const metadata: Metadata = { title: 'Choose a new password | Keep Me Coding' };

export default function ResetPasswordPage() {
  return (
    <AuthFrame mode="reset">
      <Suspense fallback={<p role="status" className="text-sm text-secondary">Loading the form…</p>}>
        <AuthForm mode="reset" />
      </Suspense>
    </AuthFrame>
  );
}
