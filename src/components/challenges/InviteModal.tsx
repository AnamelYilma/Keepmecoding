'use client';

import { useCallback, useEffect, useState } from 'react';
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
  const [expiresInDays, setExpiresInDays] = useState<number>(0);

  const [invites, setInvites] = useState<InviteRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loadingManagement, setLoadingManagement] = useState(canManageInvites);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const loadAuthorManagement = useCallback(async () => {
    if (!canManageInvites) return;
    setLoadingManagement(true);
    try {
      const [invRes, memRes] = await Promise.all([
        fetch(`/api/challenges/${challengeId}/invites`, { cache: 'no-store' }),
        fetch(`/api/challenges/${challengeId}/members`, { cache: 'no-store' }),
      ]);
      const [invBody, memBody] = await Promise.all([
        readJsonSafely(invRes),
        readJsonSafely(memRes),
      ]);
      if (invRes.ok && Array.isArray(invBody?.invites)) {
        setInvites(invBody.invites as InviteRecord[]);
      }
      if (memRes.ok && Array.isArray(memBody?.members)) {
        setMembers(memBody.members as MemberRecord[]);
      }
    } catch {
      // Keep primary share box usable even if management list transiently fails
    } finally {
      setLoadingManagement(false);
    }
  }, [canManageInvites, challengeId]);

  useEffect(() => {
    if (!isOpen || !canManageInvites) {
      return;
    }

    let active = true;
    fetch(`/api/challenges/${challengeId}/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresInDays }),
    })
      .then(async (res) => {
        const data = await readJsonSafely(res);
        if (!res.ok) {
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
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy link to clipboard.');
    }
  };

  const handleNativeShare = async () => {
    if (!shareableUrl || typeof navigator === 'undefined' || !navigator.share) {
      void handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: `KeepCoding: ${challengeTitle}`,
        text: `Take on this ${visibility} coding challenge on KeepCoding!`,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#12151e] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#88BDA4] shrink-0">
              <Share2 size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="invite-modal-title" className="text-base font-semibold text-zinc-100">
                {isPublic ? 'Share Challenge' : 'Invite Developers'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-xs sm:max-w-sm">
                {challengeTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#88BDA4]"
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Visibility context badge */}
        <div className="flex items-center gap-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs">
          <Shield size={15} className={visibility === 'private' ? 'text-amber-400' : 'text-emerald-400'} aria-hidden="true" />
          <p className="text-zinc-300 leading-relaxed">
            {visibility === 'private' ? (
              <>
                <strong className="text-amber-400 font-medium">Private challenge:</strong> Only developers who accept an active invite link have access.
              </>
            ) : (
              <>
                <strong className="text-emerald-400 font-medium">Public challenge:</strong> Anyone with this link can practice and submit solutions.
              </>
            )}
          </p>
        </div>

        {/* Link Generator Box */}
        <div className="space-y-2">
          <label className="text-xs font-mono font-medium text-zinc-300 uppercase tracking-wider block">
            {isPublic ? 'Shareable Link' : 'Shareable Invite Link'}
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                readOnly
                value={loading && !shareableUrl ? 'Generating unique invite link...' : shareableUrl}
                placeholder={canManageInvites && !shareableUrl ? 'Choose an expiration below to create a new link' : ''}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-200 font-mono outline-none focus:border-[#88BDA4]/60 select-all"
              />
              {loading && (
                <div className="absolute right-3 top-2.5">
                  <Loader2 size={16} className="animate-spin text-[#88BDA4]" aria-hidden="true" />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!shareableUrl}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                copied
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-[#88BDA4] hover:bg-[#9cd1b8] text-zinc-950 active:scale-95'
              }`}
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Copied!</span>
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
          <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">Link Expiration:</span>
            <div className="inline-flex rounded-lg bg-zinc-950 p-1 border border-zinc-800">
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
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    expiresInDays === opt.value
                      ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {statusMessage && (
          <p role="status" aria-live="polite" className="text-xs text-emerald-400 bg-zinc-950 border border-emerald-500/30 p-2.5 rounded-xl">
            {statusMessage}
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs text-rose-400 bg-zinc-950 border border-rose-500/30 p-2.5 rounded-xl">
            {error}
          </p>
        )}

        {/* Author Invite & Member Management */}
        {canManageInvites && (
          <div className="space-y-4 pt-3 border-t border-zinc-800">
            {/* Active Invite Links */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                  Active invite links ({activeInvites.length})
                </h3>
                {loadingManagement && <Loader2 size={13} className="animate-spin text-zinc-400" aria-hidden="true" />}
              </div>
              {!loadingManagement && activeInvites.length === 0 ? (
                <p className="text-xs text-zinc-500">No active invite links.</p>
              ) : (
                <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950">
                  {activeInvites.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono text-zinc-200 truncate">{inv.token.slice(0, 14)}...</p>
                        <p className="text-[11px] text-zinc-500">
                          Uses: {inv.uses_count}{inv.max_uses ? ` / ${inv.max_uses}` : ''}
                          {' · '}
                          {inv.expires_at ? `Expires ${new Date(inv.expires_at).toLocaleDateString()}` : 'No expiry'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopy(`${origin}/join/${inv.token}`)}
                          className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 cursor-pointer"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv)}
                          disabled={revokingId === inv.id}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-zinc-900 px-2 py-1 text-[11px] text-rose-400 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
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
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono flex items-center gap-1.5">
                <Users size={13} aria-hidden="true" />
                <span>Members with access ({members.length})</span>
              </h3>
              {!loadingManagement && members.length === 0 ? (
                <p className="text-xs text-zinc-500">No members have joined yet.</p>
              ) : (
                <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950">
                  {members.map((member) => (
                    <li key={member.access_id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-zinc-200 font-medium truncate">{member.member_name}</p>
                        <p className="text-[11px] text-zinc-500">
                          Joined {new Date(member.granted_at).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveMember(member)}
                        disabled={removingUserId === member.user_id}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-zinc-900 px-2.5 py-1 text-[11px] text-rose-400 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer shrink-0"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <Share2 size={13} aria-hidden="true" />
              <span>Share Via Device</span>
            </button>
          ) : <div />}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
