import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import AuthFrame from '../AuthFrame';

export const metadata: Metadata = { title: 'Email link no longer works | Keep Me Coding' };

type Props = { searchParams: Promise<{ type?: string }> };

// Reached when an email link is expired, already used or incomplete.
async function LinkErrorContent({ searchParams }: Props) {
  const isReset = (await searchParams).type === 'reset';
  return (
    <>
      <div className="auth-form-heading">
        <h1>This email link no longer works</h1>
        <p>
          {isReset
            ? 'Your password was not changed. The link may have expired, been used already, or been opened in a different browser. Request a new one and open it in this browser.'
            : 'It may have expired or been used already. If you clicked it before, your email may already be confirmed, so try signing in first.'}
        </p>
      </div>
      <div className="auth-link-actions">
        <Link className="auth-submit" href={isReset ? '/forgot-password' : '/login'}>
          <span>{isReset ? 'Request a new reset link' : 'Sign in'}</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link className="auth-text-link" href={isReset ? '/login' : '/resend-confirmation'}>
          {isReset ? 'Back to sign in' : 'Send a new confirmation email'}
        </Link>
      </div>
    </>
  );
}

export default function AuthLinkErrorPage({ searchParams }: Props) {
  return (
    <AuthFrame mode="reset">
      <Suspense fallback={<p role="status" className="text-sm text-secondary">Loading…</p>}>
        <LinkErrorContent searchParams={searchParams} />
      </Suspense>
    </AuthFrame>
  );
}
