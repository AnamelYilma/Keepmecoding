'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { buttonClass, dangerClass } from './styles';
import { useAdminAction } from './useAdminAction';

const count = (amount: number, kind: string) => `${amount} ${kind} ${amount === 1 ? 'challenge' : 'challenges'}`;

export default function UserActions({ id, name, banned, publicChallenges, privateChallenges }: {
  id: string;
  name: string;
  banned: boolean;
  publicChallenges: number;
  privateChallenges: number;
}) {
  const [open, setOpen] = useState<'ban' | 'delete' | null>(null);
  const { busy, error, setError, run } = useAdminAction();
  const url = `/api/admin/users/${id}`;

  function show(dialog: 'ban' | 'delete') {
    setError('');
    setOpen(dialog);
  }

  async function ban(hideChallenges: boolean) {
    if (await run(url, 'PATCH', { action: 'ban', hideChallenges })) setOpen(null);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {banned
        ? <button type="button" disabled={busy} className={buttonClass} onClick={() => void run(url, 'PATCH', { action: 'unban' })}>Unban</button>
        : <button type="button" disabled={busy} className={buttonClass} onClick={() => show('ban')}>Ban</button>}
      <button type="button" disabled={busy} className={dangerClass} onClick={() => show('delete')}>Delete account</button>
      {error && !open && <p role="alert" className="w-full text-sm text-status-fail">{error}</p>}
      <ConfirmDialog
        isOpen={open === 'ban'}
        title={`Ban ${name}?`}
        description={`They are signed out, cannot sign in, and their agent keys stop working. You can unban them later.${
          publicChallenges > 0 ? ` They have ${count(publicChallenges, 'public')}. Hidden challenges stay hidden after an unban until you show them again.` : ''
        }`}
        confirmLabel="Ban only"
        alternative={publicChallenges > 0 ? { label: 'Ban and hide challenges', onConfirm: () => ban(true) } : undefined}
        loading={busy}
        error={error}
        onCancel={() => setOpen(null)}
        onConfirm={() => ban(false)}
      />
      <ConfirmDialog
        isOpen={open === 'delete'}
        title={`Delete ${name}?`}
        description={`This deletes the account, its practice history, ${count(publicChallenges, 'public')} and ${count(privateChallenges, 'private')}. Other people lose access to those challenges. This cannot be undone. A ban is the safer choice.`}
        confirmLabel="Delete account"
        confirmKeyword="DELETE"
        loading={busy}
        error={error}
        onCancel={() => setOpen(null)}
        onConfirm={async () => {
          if (await run(url, 'DELETE', undefined, '/admin/users')) setOpen(null);
        }}
      />
    </div>
  );
}
