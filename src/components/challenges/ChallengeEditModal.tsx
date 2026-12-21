'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { CustomSelect, type SelectOption } from '@/components/ui/CustomSelect';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

export interface EditableChallengeData {
  id: string;
  title: string;
  summary: string;
  topic: string;
  visibility: 'public' | 'private' | 'temporary';
  reason: string;
  learning_goal: string;
}

interface ChallengeEditModalProps {
  challenge: EditableChallengeData;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updated: EditableChallengeData) => void;
}

const VISIBILITY_OPTIONS: SelectOption<'public' | 'private'>[] = [
  { value: 'private', label: 'Private (only you and invited solvers)' },
  { value: 'public', label: 'Public (visible in Challenge Library)' },
];

export function ChallengeEditModal({
  challenge,
  isOpen,
  onClose,
  onSaved,
}: ChallengeEditModalProps) {
  const [title, setTitle] = useState(challenge.title);
  const [summary, setSummary] = useState(challenge.summary);
  const [topic, setTopic] = useState(challenge.topic);
  const [visibility, setVisibility] = useState<'public' | 'private'>(
    challenge.visibility === 'public' ? 'public' : 'private'
  );
  const [reason, setReason] = useState(challenge.reason || '');
  const [learningGoal, setLearningGoal] = useState(challenge.learning_goal || '');
  const [explanation, setExplanation] = useState('');
  const [sourcesText, setSourcesText] = useState('');
  const [loadingSolution, setLoadingSolution] = useState(isOpen);
  const [solutionLoaded, setSolutionLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch(`/api/challenges/${challenge.id}/solution`)
      .then(async (res) => {
        const body = await readJsonSafely(res);
        if (!res.ok || !body?.learning) return;
        const learning = body.learning as {
          explanation?: string;
          sources?: Array<{ label: string; url: string }>;
        };
        if (active) {
          setExplanation(learning.explanation || '');
          setSourcesText(
            Array.isArray(learning.sources)
              ? learning.sources.map((s) => (s.label ? `${s.label} | ${s.url}` : s.url)).join('\n')
              : ''
          );
          setSolutionLoaded(true);
        }
      })
      .catch(() => {
        // Non-blocking: author can still edit challenge metadata if solution fetch fails
      })
      .finally(() => {
        if (active) setLoadingSolution(false);
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, challenge.id, onClose, saving]);

  if (!isOpen) return null;

  function parseSources() {
    return sourcesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, ...rest] = line.split('|');
        const url = rest.length ? rest.join('|').trim() : label.trim();
        return { label: rest.length ? label.trim() : url, url };
      });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);

    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        summary: summary.trim(),
        topic: topic.trim(),
        visibility,
        reason: reason.trim(),
        learningGoal: learningGoal.trim(),
      };
      if (solutionLoaded || explanation.trim() || sourcesText.trim()) {
        payload.explanation = explanation.trim();
        payload.sources = parseSources();
      }

      const res = await fetch(`/api/challenges/${challenge.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await readJsonSafely(res);
      if (!res.ok || !body?.challenge) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not update this challenge.'));
      }
      const updated = body.challenge as EditableChallengeData;
      onSaved(updated);
      onClose();
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not save your changes. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'w-full rounded-lg border border-control bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-secondary focus:border-border-subtle focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-challenge-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/80 "
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl border border-border-subtle bg-surface overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 id="edit-challenge-title" className="text-base font-semibold text-foreground">
            Edit Challenge
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1 rounded-lg text-secondary hover:text-foreground hover:bg-surface-hover disabled:opacity-50"
            aria-label="Close edit modal"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <p className="rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-xs text-status-fail" role="alert">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="edit-title" className="mb-1 block text-xs font-medium text-foreground">
              Title
            </label>
            <input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              maxLength={120}
              required
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-topic" className="mb-1 block text-xs font-medium text-foreground">
                Topic
              </label>
              <input
                id="edit-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                minLength={1}
                maxLength={80}
                required
                className={inputClass}
              />
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-foreground">Visibility</span>
              <CustomSelect
                value={visibility}
                onChange={setVisibility}
                options={VISIBILITY_OPTIONS}
                aria-label="Challenge visibility"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-summary" className="mb-1 block text-xs font-medium text-foreground">
              Summary
            </label>
            <textarea
              id="edit-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              minLength={10}
              maxLength={500}
              rows={2}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="edit-reason" className="mb-1 block text-xs font-medium text-foreground">
              Why this problem matters (optional)
            </label>
            <textarea
              id="edit-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
              rows={2}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="edit-goal" className="mb-1 block text-xs font-medium text-foreground">
              Practice goal (optional)
            </label>
            <textarea
              id="edit-goal"
              value={learningGoal}
              onChange={(e) => setLearningGoal(e.target.value)}
              maxLength={500}
              rows={2}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="edit-explanation" className="mb-1 flex items-center justify-between text-xs font-medium text-foreground">
              <span>Author explanation (unlocked after pass)</span>
              {loadingSolution && <span className="text-xs text-secondary">Loading...</span>}
            </label>
            <textarea
              id="edit-explanation"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              maxLength={8000}
              rows={3}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="edit-sources" className="mb-1 block text-xs font-medium text-foreground">
              Reference links (one per line: Label | https://...)
            </label>
            <textarea
              id="edit-sources"
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              rows={2}
              placeholder="MDN Docs | https://developer.mozilla.org/..."
              className={`${inputClass} font-mono text-xs`}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-control bg-surface px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-hover disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-primary hover:bg-brand-primary-hover px-4 py-2 text-xs font-semibold text-brand-primary-foreground disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Save size={13} aria-hidden="true" />}
              <span>{saving ? 'Saving...' : 'Save changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
