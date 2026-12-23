import Link from 'next/link';
import { Suspense } from 'react';
import BrandMark from '@/components/ui/BrandMark';
import './auth.css';

// Sign in and sign up show a short note about practice after the form.
// Recovery screens (mode "reset") show only the task.
export default function AuthFrame({
  children,
  mode,
}: {
  children: React.ReactNode;
  mode: 'signup' | 'login' | 'reset';
}) {
  return (
    <div className="kmc">
    <main className="auth-page">
      <header className="auth-header">
        <nav className="auth-route-nav" aria-label="Site">
          <Link href="/" className="auth-brand" aria-label="Keep Me Coding home">
            <BrandMark />
          </Link>
        </nav>
      </header>

      <div className={`auth-layout auth-layout--${mode}`}>
        <section className={`auth-panel auth-panel--${mode}`} aria-label="Account form">
          <div className="auth-panel-inner">
            <Suspense fallback={<p role="status" className="auth-field-hint">Loading the form…</p>}>
              {children}
            </Suspense>
          </div>
        </section>

        {mode !== 'reset' && (
          <aside className={`auth-story auth-story--${mode}`} aria-label="About practice on Keep Me Coding">
            {mode === 'signup' ? (
              <>
                <h2>
                  Practice what you <em>actually build.</em>
                </h2>
                <p className="auth-story-lede">
                  Short coding drills with real files and tests. You write the code yourself.
                </p>
                <ul className="auth-story-list">
                  <li>
                    <strong>Practice tracks</strong>
                    Ten tracks, from frontend forms to APIs, databases and mobile sync. Levels 1 to 12.
                  </li>
                  <li>
                    <strong>Checked by tests</strong>
                    Run the tests in the editor, then submit to see which checks passed.
                  </li>
                </ul>
              </>
            ) : (
              <>
                <h2>
                  Build real <em>muscle memory.</em>
                </h2>
                <p className="auth-story-lede">
                  Read the task, solve the edge cases by hand and learn from the feedback.
                </p>
                <ul className="auth-story-list">
                  <li>
                    <strong>Your practice history</strong>
                    Your attempts are saved to your account, so you can see them on any device.
                  </li>
                  <li>
                    <strong>Your challenges</strong>
                    Open the private challenges you created or were invited to.
                  </li>
                </ul>
              </>
            )}
          </aside>
        )}
      </div>
    </main>
    </div>
  );
}
