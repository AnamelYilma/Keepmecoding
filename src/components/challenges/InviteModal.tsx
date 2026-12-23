'use client';

import { copyText } from '@/lib/clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, Share2, Shield, Trash2, UserMinus, Users, X } from 'lucide-react';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

interface InviteModalProps {
  challengeId: string;
  challengeTitle: string;
  visibility: string;
  isOwner?: boolean;
  isOpen: boolean;
  onClose: () => void;
}

interface InviteRecord {
  id: string;
  token: string;
  max_uses: number | null;
  uses_count: number;
  expires_at: string | null;
  is_revoked: boolean;
  created_at: string;
}

interface MemberRecord {
  access_id: string;
  user_id: string;
  member_name: string;
  granted_at: string;
}

export function InviteModal({
  challengeId,
  challengeTitle,
  visibility,
  isOwner = false,
  isOpen,
  onClose,
}: InviteModalProps) {
  const isBuiltin = challengeId.startsWith('builtin:');
  const cleanBuiltinId = isBuiltin ? challengeId.replace(/^builtin:/, '') : challengeId;
  const isPublic = visibility === 'public' || isBuiltin;
  const canManageInvites = isOwner && !isBuiltin;

  const [token, setToken] = useState<string>('');
  const [loading, setLoading] = useState(canManageInvites);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [managementError, setManagementError] = useState('');
  const [expiresInDays, setExpiresInDays] = useState<number>(0);

  const [invites, setInvites] = useState<InviteRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loadingManagement, setLoadingManagement] = useState(canManageInvites);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const loadAuthorManagement = useCallback(async () => {
    if (!canManageInvites) return;
    setLoadingManagement(true);
    setManagementError('');
    try {
      const [invRes, memRes] = await Promise.all([
        fetch(`/api/challenges/${challengeId}/invites`, { cache: 'no-store' }),
        fetch(`/api/challenges/${challengeId}/members`, { cache: 'no-store' }),
      ]);
      const [invBody, memBody] = await Promise.all([
        readJsonSafely(invRes),
        readJsonSafely(memRes),
      ]);
      const failedParts: string[] = [];
      if (invRes.ok && Array.isArray(invBody?.invites)) {
        setInvites(invBody.invites as InviteRecord[]);
      } else {
        failedParts.push('invite links');
      }
      if (memRes.ok && Array.isArray(memBody?.members)) {
        setMembers(memBody.members as MemberRecord[]);
      } else {
        failedParts.push('members');
      }
      if (failedParts.length > 0) {
        setManagementError(`Could not load ${failedParts.join(' and ')}. Close and reopen this dialog to retry.`);
      }
    } catch {
      setManagementError('Could not load invite links and members right now. Please try again.');
    } finally {
      setLoadingManagement(false);
    }
  }, [canManageInvites, challengeId]);

  const createdKeysRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!isOpen || !canManageInvites) {
      return;
    }

    const requestKey = `${challengeId}:${expiresInDays}`;
    if (expiresInDays > 0 && createdKeysRef.current.has(requestKey)) {
      setLoading(false);
      void loadAuthorManagement();
      return;
    }
    createdKeysRef.current.add(requestKey);

    let active = true;
    fetch(`/api/challenges/${challengeId}/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresInDays }),
    })
      .then(async (res) => {
        const data = await readJsonSafely(res);
        if (!res.ok) {
          createdKeysRef.current.delete(requestKey);
          if (!isPublic) {
            throw new Error(responseErrorMessage(data, res.status, 'Could not create invite link.'));
          }
          return;
        }
        const invite = data?.invite as { token?: string } | undefined;
        if (active && invite?.token) {
          setToken(invite.token);
        }
        if (active) {
          void loadAuthorManagement();
        }
      })
      .catch((err) => {
        createdKeysRef.current.delete(requestKey);
        if (active && !isPublic) {
          setError(humanizeClientError(err, 'We could not create the invite link right now. Please try again.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, canManageInvites, challengeId, expiresInDays, isPublic, loadAuthorManagement]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const defaultUrl = isBuiltin
    ? `${origin}/studio?builtin=${cleanBuiltinId}`
    : isPublic
    ? `${origin}/challenges/${challengeId}`
    : '';

  const shareableUrl = token ? `${origin}/join/${token}` : defaultUrl;

  const handleCopy = async (value = shareableUrl) => {
    if (!value) return;
    if (await copyText(value)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setCopied(false);
      setError('Your browser blocked copying. Select the link above and copy it yourself.');
    }
  };

  const handleNativeShare = async () => {
    if (!shareableUrl || typeof navigator === 'undefined' || !navigator.share) {
      void handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: `Keep Me Coding: ${challengeTitle}`,
        text: `Practice this coding challenge on Keep Me Coding: ${challengeTitle}`,
        url: shareableUrl,
      });
    } catch {
      // User dismissed native share dialog
    }
  };

  const handleRevokeInvite = async (invite: InviteRecord) => {
    if (revokingId) return;
    setRevokingId(invite.id);
    setError('');
    setStatusMessage('');
    try {
      const res = await fetch(`/api/challenges/${challengeId}/invites`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteId: invite.id }),
      });
      const body = await readJsonSafely(res);
      if (!res.ok) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not revoke invite link.'));
      }
      setInvites((prev) => prev.map((item) => (item.id === invite.id ? { ...item, is_revoked: true } : item)));
      if (token === invite.token) {
        setToken('');
        createdKeysRef.current.delete(`${challengeId}:${expiresInDays}`);
      }
      setStatusMessage('Invite link revoked.');
    } catch (cause) {
      setError(humanizeClientError(cause, 'Could not revoke invite link. Please try again.'));
    } finally {
      setRevokingId(null);
    }
  };

  const handleRemoveMember = async (member: MemberRecord) => {
    if (removingUserId) return;
    setRemovingUserId(member.user_id);
    setError('');
    setStatusMessage('');
    try {
      const res = await fetch(`/api/challenges/${challengeId}/members`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: member.user_id }),
      });
      const body = await readJsonSafely(res);
      if (!res.ok) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not remove member access.'));
      }
      setMembers((prev) => prev.filter((item) => item.user_id !== member.user_id));
      setStatusMessage(`Removed access for ${member.member_name}.`);
    } catch (cause) {
      setError(humanizeClientError(cause, 'Could not remove member access. Please try again.'));
    } finally {
      setRemovingUserId(null);
    }
  };

  const supportsNativeShare = typeof navigator !== 'undefined' && Boolean(navigator.share);
  const activeInvites = invites.filter((inv) => !inv.is_revoked);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/80 "
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface border border-border-subtle flex items-center justify-center text-brand-primary shrink-0">
              <Share2 size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="invite-modal-title" className="text-base font-semibold text-foreground">
                {isPublic ? 'Share Challenge' : 'Invite Developers'}
              </h2>
              <p className="text-xs text-secondary mt-0.5 truncate max-w-xs sm:max-w-sm">
                {challengeTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary"
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Visibility context badge */}
        <div className="flex items-center gap-2 p-3 rounded-xl bg-canvas border border-border-subtle text-xs">
          <Shield size={15} className={visibility === 'private' ? 'text-status-warn' : 'text-status-pass'} aria-hidden="true" />
          <p className="text-foreground leading-relaxed">
            {visibility === 'private' ? (
              <>
                <strong className="text-status-warn font-medium">Private:</strong> Only people who open an active invite link and sign in can open it.
              </>
            ) : (
              <>
                <strong className="text-status-pass font-medium">Public:</strong> Anyone with this link can practice it after signing in.
              </>
            )}
          </p>
        </div>

        {/* Link Generator Box */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground block">
            {isPublic ? 'Shareable Link' : 'Shareable Invite Link'}
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                readOnly
                value={loading && !shareableUrl ? 'Generating unique invite link...' : shareableUrl}
                placeholder={canManageInvites && !shareableUrl ? 'Choose an expiration below to create a new link' : ''}
                className="w-full rounded-xl border border-control bg-canvas px-4 py-2 text-xs text-foreground font-mono outline-none focus:border-brand-primary select-all"
              />
              {loading && (
                <div className="absolute right-3 top-2.5">
                  <Loader2 size={16} className="animate-spin text-brand-primary" aria-hidden="true" />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!shareableUrl}
              className={`inline-flex items-center gap-1 px-4 py-2 rounded-xl font-semibold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                copied
                  ? 'bg-status-pass text-brand-primary-foreground'
                  : 'bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground active:scale-95'
              }`}
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Expiration Settings (author only) */}
        {canManageInvites && (
          <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-xs text-secondary">
            <span className="font-medium">Link Expiration:</span>
            <div className="inline-flex rounded-lg bg-canvas p-1 border border-border-subtle">
              {[
                { label: 'Never', value: 0 },
                { label: '7 days', value: 7 },
                { label: '30 days', value: 30 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setExpiresInDays(opt.value);
                  }}
                  className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    expiresInDays === opt.value
                      ? 'bg-selected text-foreground '
                      : 'text-secondary hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {statusMessage && (
          <p role="status" aria-live="polite" className="text-xs text-status-pass bg-canvas border border-border-subtle p-2 rounded-xl">
            {statusMessage}
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs text-status-fail bg-canvas border border-border-subtle p-2 rounded-xl">
            {error}
          </p>
        )}

        {managementError && (
          <p role="alert" className="text-xs text-status-warn bg-canvas border border-border-subtle p-2 rounded-xl">
            {managementError}
          </p>
        )}

        {/* Author Invite & Member Management */}
        {canManageInvites && (
          <div className="space-y-4 pt-3 border-t border-border-subtle">
            {/* Active Invite Links */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Active invite links ({activeInvites.length})
                </h3>
                {loadingManagement && <Loader2 size={13} className="animate-spin text-secondary" aria-hidden="true" />}
              </div>
              {!loadingManagement && activeInvites.length === 0 ? (
                <p className="text-xs text-secondary">No active invite links.</p>
              ) : (
                <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-canvas">
                  {activeInvites.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono text-foreground truncate">{inv.token.slice(0, 14)}...</p>
                        <p className="text-xs text-secondary">
                          Uses: {inv.uses_count}{inv.max_uses ? ` / ${inv.max_uses}` : ''}
                          {' · '}
                          {inv.expires_at ? `Expires ${new Date(inv.expires_at).toLocaleDateString()}` : 'No expiry'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopy(`${origin}/join/${inv.token}`)}
                          className="rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs text-foreground hover:border-control hover:text-foreground cursor-pointer"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv)}
                          disabled={revokingId === inv.id}
                          className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs text-status-fail hover:bg-surface-hover disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 size={11} aria-hidden="true" />
                          <span>{revokingId === inv.id ? 'Revoking...' : 'Revoke'}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Enrolled Members */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1">
                <Users size={13} aria-hidden="true" />
                <span>Members with access ({members.length})</span>
              </h3>
              {!loadingManagement && members.length === 0 ? (
                <p className="text-xs text-secondary">No members have joined yet.</p>
              ) : (
                <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-canvas">
                  {members.map((member) => (
                    <li key={member.access_id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-foreground font-medium truncate">{member.member_name}</p>
                        <p className="text-xs text-secondary">
                          Joined {new Date(member.granted_at).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveMember(member)}
                        disabled={removingUserId === member.user_id}
                        className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs text-status-fail hover:bg-surface-hover disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <UserMinus size={11} aria-hidden="true" />
                        <span>{removingUserId === member.user_id ? 'Removing...' : 'Remove'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 flex items-center justify-between">
          {supportsNativeShare ? (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-control bg-surface hover:bg-surface-hover text-xs font-medium text-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <Share2 size={13} aria-hidden="true" />
              <span>Share Via Device</span>
            </button>
          ) : <div />}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-selected hover:bg-surface-hover text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
