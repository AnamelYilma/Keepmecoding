'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { buttonClass, dangerClass } from './styles';
import { useAdminAction } from './useAdminAction';

export default function ChallengeActions({ id, title, hidden, afterDelete }: {
  id: string;
  title: string;
  hidden: boolean;
  /** Where to go after a delete, when this page would no longer exist. */
  afterDelete?: string;
}) {
  const [open, setOpen] = useState<'hide' | 'delete' | null>(null);
  const { busy, error, setError, run } = useAdminAction();

  async function setHidden(action: 'hide' | 'unhide') {
    if (await run('/api/admin/reports', 'POST', { challengeId: id, action })) setOpen(null);
  }

  function show(dialog: 'hide' | 'delete') {
    setError('');
    setOpen(dialog);
  }

  return (
    <div className="flex gap-2 max-md:flex-wrap max-md:justify-end">
      {hidden
        ? <button type="button" disabled={busy} className={buttonClass} onClick={() => void setHidden('unhide')}>Unhide</button>
        : <button type="button" disabled={busy} className={buttonClass} onClick={() => show('hide')}>Hide</button>}
      <button type="button" disabled={busy} className={dangerClass} onClick={() => show('delete')}>Delete</button>
      {error && !open && <p role="alert" className="text-sm text-status-fail">{error}</p>}
      <ConfirmDialog
        isOpen={open === 'hide'}
        title="Hide this challenge?"
        description={`"${title}" leaves the public library. Its creator still sees it, and you can show it again. Reports about it are cleared.`}
        confirmLabel="Hide challenge"
        destructive={false}
        loading={busy}
        error={error}
        onCancel={() => setOpen(null)}
        onConfirm={() => setHidden('hide')}
      />
      <ConfirmDialog
        isOpen={open === 'delete'}
        title="Delete this challenge?"
        description={`"${title}", its solution and its attempts will be deleted for everyone. This cannot be undone. To only take it off the site, hide it.`}
        confirmLabel="Delete challenge"
        confirmKeyword="DELETE"
        loading={busy}
        error={error}
        onCancel={() => setOpen(null)}
        onConfirm={async () => {
          if (await run(`/api/admin/challenges/${id}`, 'DELETE', undefined, afterDelete)) setOpen(null);
        }}
      />
    </div>
  );
}
