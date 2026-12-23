import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import AuthFrame from '../AuthFrame';

export const metadata: Metadata = { title: 'Email link no longer works | Keep Me Coding' };

// Reached when an email link is missing its code, expired or already used.
// Nothing was changed, so the page never says a reset worked.
export default function AuthLinkErrorPage() {
  return (
    <AuthFrame mode="reset">
      <div className="auth-form-heading">
        <h1>This email link no longer works</h1>
        <p>
          The link may have expired, been used already, or been copied only in part. Opening it
          changed nothing in your account. Ask for a new link to continue.
        </p>
      </div>
      <div className="auth-link-actions">
        <Link className="auth-submit" href="/forgot-password">
          <span>Request a new link</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link className="auth-text-link" href="/login">
          Back to sign in
        </Link>
      </div>
    </AuthFrame>
  );
}
