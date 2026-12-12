'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Save, Trash2, User } from 'lucide-react';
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
}: {
  initialUser?: { id: string; email?: string; name: string } | null;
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
  const [passwordError, setPasswordError] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/account', { cache: 'no-store' })
      .then(async (res) => {
        const body = await readJsonSafely(res);
        if (!res.ok || !body?.user) return;
        const loaded = body.user as AccountProfile;
        if (!active) return;
        setProfile(loaded);
        setFullName(loaded.fullName);
        setNavUser({ id: loaded.id, email: loaded.email, name: loaded.fullName });
      })
      .catch(() => {
        // Initial server user remains displayed if transient fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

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
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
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
    'w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none';

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppNav user={navUser} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 space-y-6">
        <header className="border-b border-zinc-800 pb-5">
          <h1 className="text-xl font-semibold tracking-tight">Account settings</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Update your display name, password, or permanently delete your account.
          </p>
        </header>

        {/* Section 1: Profile */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4" aria-labelledby="profile-heading">
          <div className="flex items-center gap-2">
            <User size={16} className="text-zinc-400" aria-hidden="true" />
            <h2 id="profile-heading" className="text-sm font-semibold">Profile</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profile?.email && (
              <div>
                <label htmlFor="account-email" className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Email
                </label>
                <input
                  id="account-email"
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-400 opacity-80 cursor-not-allowed"
                />
              </div>
            )}

            <div>
              <label htmlFor="account-full-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Display name
              </label>
              <input
                id="account-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                minLength={2}
                maxLength={80}
                required
                placeholder="Your display name"
                className={inputClass}
              />
            </div>

            {profileError && (
              <p role="alert" className="flex items-center gap-2 text-xs text-rose-400">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{profileError}</span>
              </p>
            )}
            {profileMessage && (
              <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{profileMessage}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile || fullName.trim().length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#88BDA4] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-[#9cd1b8] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {savingProfile ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Save size={13} aria-hidden="true" />}
              <span>{savingProfile ? 'Saving...' : 'Save display name'}</span>
            </button>
          </form>
        </section>

        {/* Section 2: Password */}
        {profile?.hasPasswordProvider !== false && (
          <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4" aria-labelledby="password-heading">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-zinc-400" aria-hidden="true" />
                <h2 id="password-heading" className="text-sm font-semibold">Change password</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                {showPasswords ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                <span>{showPasswords ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label htmlFor="current-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Current password
                </label>
                <input
                  id="current-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    New password
                  </label>
                  <input
                    id="new-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="confirm-new-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={8}
                    maxLength={128}
                    required
                    autoComplete="new-password"
                    className={inputClass}
                  />
                </div>
              </div>

              {passwordError && (
                <p role="alert" className="flex items-center gap-2 text-xs text-rose-400">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{passwordError}</span>
                </p>
              )}
              {passwordMessage && (
                <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-emerald-400">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>{passwordMessage}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {savingPassword && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
                <span>{savingPassword ? 'Updating...' : 'Update password'}</span>
              </button>
            </form>
          </section>
        )}

        {/* Section 3: Danger Zone */}
        <section className="rounded-xl border border-rose-500/30 bg-zinc-900 p-5 space-y-3" aria-labelledby="danger-heading">
          <h2 id="danger-heading" className="text-sm font-semibold text-rose-400">Delete account</h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            Permanently delete your KeepCoding account and cascade-remove your authored challenges, solutions, invite links,
            agent API keys, and practice history. This cannot be undone.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-zinc-800 cursor-pointer"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>Delete account</span>
          </button>
        </section>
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
