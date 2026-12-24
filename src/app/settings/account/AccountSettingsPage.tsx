'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Trash2 } from 'lucide-react';
import { AiKeySection } from './AiKeySection';
import AppNav from '@/components/navigation/AppNav';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { clearUserLocalData } from '@/lib/storage/clear-user-data';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

interface AccountProfile {
  id: string;
  email: string;
  fullName: string;
  hasPasswordProvider: boolean;
  createdAt?: string;
}

export default function AccountSettingsPage({
  initialUser = null,
  returnTo = null,
}: {
  initialUser?: { id: string; email?: string; name: string } | null;
  returnTo?: string | null;
}) {
  const router = useRouter();
  const [navUser, setNavUser] = useState(initialUser);
  const [profile, setProfile] = useState<AccountProfile | null>(
    initialUser
      ? {
          id: initialUser.id,
          email: initialUser.email ?? '',
          fullName: initialUser.name,
          hasPasswordProvider: true,
        }
      : null
  );

  const [fullName, setFullName] = useState(initialUser?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const incorrectPassword = 'Current password is incorrect.';
  const [passwordError, setPasswordError] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // ready: details shown. loading: first fetch with no server user yet. unavailable: no account service.
  // stale: the refresh failed, so the details from the server render are shown with a retry.
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'unavailable' | 'stale'>(
    initialUser ? 'ready' : 'loading'
  );
  const [reloadNonce, setReloadNonce] = useState(0);

  const applyLoadFailure = useCallback((status: number) => {
    setLoadState(status === 503 ? 'unavailable' : 'stale');
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/account', { cache: 'no-store' })
      .then(async (res) => {
        const body = await readJsonSafely(res);
        if (!active) return;
        if (!res.ok || !body?.user) {
          applyLoadFailure(res.status);
          return;
        }
        const loaded = body.user as AccountProfile;
        setProfile(loaded);
        setFullName(loaded.fullName);
        setNavUser({ id: loaded.id, email: loaded.email, name: loaded.fullName });
        setLoadState('ready');
      })
      .catch(() => {
        if (active) applyLoadFailure(0);
      });
    return () => {
      active = false;
    };
  }, [reloadNonce, applyLoadFailure]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (savingProfile) return;
    setProfileError('');
    setProfileMessage('');
    setSavingProfile(true);

    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_profile', fullName: fullName.trim() }),
      });
      const body = await readJsonSafely(res);
      if (!res.ok) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not update display name.'));
      }
      const nextName = String(body?.fullName || fullName.trim());
      setFullName(nextName);
      setProfile((prev) => (prev ? { ...prev, fullName: nextName } : prev));
      setNavUser((prev) => (prev ? { ...prev, name: nextName } : prev));
      setProfileMessage('Display name updated.');
      router.refresh();
    } catch (cause) {
      setProfileError(humanizeClientError(cause, 'Could not update display name. Please try again.'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (savingPassword) return;
    setPasswordError('');
    setPasswordMessage('');

    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.');
      document.getElementById('new-password')?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      document.getElementById('confirm-new-password')?.focus();
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const body = await readJsonSafely(res);
      if (res.status === 403 && body?.error === incorrectPassword) {
        setPasswordError(incorrectPassword);
        document.getElementById('current-password')?.focus();
        return;
      }
      if (!res.ok) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not change password.'));
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Password updated.');
    } catch (cause) {
      setPasswordError(humanizeClientError(cause, 'Could not change password. Please try again.'));
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeleteAccount() {
    if (deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError('');
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'DELETE' }),
      });
      const body = await readJsonSafely(res);
      if (!res.ok) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not delete account.'));
      }
      clearUserLocalData();
      setDeleteOpen(false);
      router.push('/');
      router.refresh();
    } catch (cause) {
      setDeleteError(humanizeClientError(cause, 'Could not delete account. Please try again.'));
      setDeletingAccount(false);
    }
  }

  const inputClass =
    'min-h-[44px] w-full rounded-md border border-control bg-canvas px-3 text-base text-foreground placeholder:text-secondary focus:border-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary aria-[invalid=true]:border-status-fail';
  const labelClass = 'mb-1.5 block text-sm font-medium text-foreground';
  const primaryButton =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface';
  const secondaryButton =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-control px-5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';
  const passwordFieldError = passwordError ? 'password-error' : undefined;
  const showForms = loadState === 'ready' || loadState === 'stale';

  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col bg-canvas font-sans text-foreground">
      <AppNav user={navUser} />

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 pb-12 sm:px-6">
        <header className="kmc-mint kmc-band">
          <h1>Account settings</h1>
          <p className="mt-1 text-base text-secondary">Change your display name or password, add your own AI key, or delete your account.</p>
        </header>

        {loadState === 'loading' && (
          <p role="status" className="flex items-center gap-2 text-base text-secondary">
            <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <span>Loading your account…</span>
          </p>
        )}

        {loadState === 'unavailable' && (
          <div role="alert" className="rounded-lg border border-border-subtle bg-surface p-5">
            <h2 className="text-lg font-semibold">Account settings are not available</h2>
            <p className="mt-1 text-base text-secondary">
              This copy of Keep Me Coding is not connected to an account service, so there is nothing to change here.
            </p>
          </div>
        )}

        {loadState === 'stale' && (
          <div role="alert" className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-base text-foreground">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-status-warn" aria-hidden="true" />
              <span>
                {profile
                  ? 'We could not refresh your account details. The details below may be out of date.'
                  : 'We could not load your account details.'}
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                if (!profile) setLoadState('loading');
                setReloadNonce((n) => n + 1);
              }}
              className={secondaryButton}
            >
              Try again
            </button>
          </div>
        )}

        {showForms && profile && (
          <section className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5" aria-labelledby="profile-heading">
            <h2 id="profile-heading" className="text-lg font-semibold">Profile</h2>

            <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
              {profile.email && (
                <div>
                  <span className={labelClass} id="account-email-label">Email</span>
                  <p aria-labelledby="account-email-label" className="break-all text-base text-secondary">{profile.email}</p>
                </div>
              )}

              <div>
                <label htmlFor="account-full-name" className={labelClass}>
                  Display name
                </label>
                <input
                  id="account-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setProfileError('');
                    setProfileMessage('');
                  }}
                  minLength={2}
                  maxLength={80}
                  required
                  autoComplete="name"
                  aria-invalid={profileError ? true : undefined}
                  aria-describedby={profileError ? 'profile-error' : 'profile-hint'}
                  className={inputClass}
                />
                <p id="profile-hint" className="mt-1.5 text-sm text-secondary">2 to 80 characters. Challenge creators see this name.</p>
              </div>

              {profileError && (
                <p id="profile-error" role="alert" className="flex items-start gap-2 text-sm text-status-fail">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{profileError}</span>
                </p>
              )}
              {profileMessage && (
                <p role="status" className="flex items-center gap-2 text-sm text-status-pass">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{profileMessage}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile || fullName.trim().length < 2 || fullName.trim() === profile.fullName}
                className={primaryButton}
              >
                {savingProfile && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                <span>{savingProfile ? 'Saving…' : 'Save display name'}</span>
              </button>
            </form>
          </section>
        )}

        {showForms && profile && profile.hasPasswordProvider !== false && (
          <section className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5" aria-labelledby="password-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="password-heading" className="text-lg font-semibold">Change password</h2>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                aria-pressed={showPasswords}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {showPasswords ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                <span>{showPasswords ? 'Hide passwords' : 'Show passwords'}</span>
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
              <div>
                <label htmlFor="current-password" className={labelClass}>
                  Current password
                </label>
                <input
                  id="current-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPasswordError('');
                  }}
                  required
                  autoComplete="current-password"
                  aria-invalid={passwordError === incorrectPassword || undefined}
                  aria-describedby={passwordFieldError}
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-password" className={labelClass}>
                    New password
                  </label>
                  <input
                    id="new-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setPasswordError('');
                    }}
                    minLength={8}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    aria-invalid={passwordError && newPassword.length < 8 ? true : undefined}
                    aria-describedby={passwordFieldError ?? 'new-password-hint'}
                    className={inputClass}
                  />
                  <p id="new-password-hint" className="mt-1.5 text-sm text-secondary">At least 8 characters.</p>
                </div>
                <div>
                  <label htmlFor="confirm-new-password" className={labelClass}>
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setPasswordError('');
                    }}
                    minLength={8}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    aria-invalid={passwordError && newPassword !== confirmPassword ? true : undefined}
                    aria-describedby={passwordFieldError}
                    className={inputClass}
                  />
                </div>
              </div>

              {passwordError && (
                <p id="password-error" role="alert" className="flex items-start gap-2 text-sm text-status-fail">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{passwordError}</span>
                </p>
              )}
              {passwordMessage && (
                <p role="status" className="flex items-center gap-2 text-sm text-status-pass">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{passwordMessage}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                className={secondaryButton}
              >
                {savingPassword && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                <span>{savingPassword ? 'Updating…' : 'Update password'}</span>
              </button>
            </form>
          </section>
        )}

        {showForms && profile && (
          <AiKeySection
            userId={profile.id}
            returnTo={returnTo}
            inputClass={inputClass}
            labelClass={labelClass}
            primaryButton={primaryButton}
            secondaryButton={secondaryButton}
          />
        )}

        {showForms && profile && (
          <section className="space-y-3 rounded-lg border border-status-fail p-5" aria-labelledby="danger-heading">
            <h2 id="danger-heading" className="text-lg font-semibold text-foreground">Delete account</h2>
            <p className="text-base leading-relaxed text-secondary">
              This deletes your Keep Me Coding account together with the challenges you wrote, their solutions and invite links,
              your agent keys and your practice history. It cannot be undone.
            </p>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setDeleteOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-status-fail px-4 text-sm font-medium text-status-fail transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Delete account…</span>
            </button>
          </section>
        )}
      </main>

      <ConfirmDialog
        isOpen={deleteOpen}
        title="Delete your account?"
        description="This permanently deletes your account, challenges, invites, agent keys, and practice history. This action cannot be reversed."
        confirmLabel="Permanently delete account"
        confirmKeyword="DELETE"
        loading={deletingAccount}
        error={deleteError}
        onCancel={() => !deletingAccount && setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}
