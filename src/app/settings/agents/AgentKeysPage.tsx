'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import AppNav from '@/components/navigation/AppNav';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { copyText } from '@/lib/clipboard';

interface AgentKey {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

type ClientId = 'claude' | 'antigravity' | 'cursor' | 'codex' | 'other';

const CLIENTS: { id: ClientId; label: string }[] = [
  { id: 'claude', label: 'Claude Code' },
  { id: 'antigravity', label: 'Antigravity' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'codex', label: 'Codex' },
  { id: 'other', label: 'Other' },
];

function setupSnippet(client: ClientId, endpoint: string): string {
  switch (client) {
    case 'claude':
      return `# User scope keeps the key in your home config, out of project files\nclaude mcp add --transport http --scope user keepcoding ${endpoint} --header "Authorization: Bearer <your key>"`;
    case 'antigravity':
      return `// ~/.gemini/config/mcp_config.json (remove this line)\n{\n  "mcpServers": {\n    "keepcoding": {\n      "serverUrl": "${endpoint}",\n      "headers": { "Authorization": "Bearer <your key>" }\n    }\n  }\n}`;
    case 'cursor':
      return `// ~/.cursor/mcp.json (set KEEPCODING_KEY in your shell profile)\n{\n  "mcpServers": {\n    "keepcoding": {\n      "url": "${endpoint}",\n      "headers": { "Authorization": "Bearer \${env:KEEPCODING_KEY}" }\n    }\n  }\n}`;
    case 'codex':
      return `# ~/.codex/config.toml (set KEEPCODING_KEY in your shell profile)\n[mcp_servers.keepcoding]\nurl = "${endpoint}"\nbearer_token_env_var = "KEEPCODING_KEY"`;
    default:
      return `Server URL: ${endpoint}\nTransport: Streamable HTTP\nHeader: Authorization: Bearer <your key>`;
  }
}

const MAX_ACTIVE_KEYS = 5;

class KeyLoadError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function fetchKeys(): Promise<AgentKey[]> {
  const res = await fetch('/api/agent-keys', { cache: 'no-store' });
  const data = await readJsonSafely(res);
  if (!res.ok || !data) throw new KeyLoadError(responseErrorMessage(data, res.status, 'Could not load agent keys.'), res.status);
  return (data.keys as AgentKey[]) ?? [];
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Never';
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={async () => {
          if (await copyText(value)) {
            setState('copied');
            setTimeout(() => setState('idle'), 1500);
          } else {
            setState('failed');
          }
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-control px-3 text-sm text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        aria-label={label}
      >
        {state === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        <span>{state === 'copied' ? 'Copied' : 'Copy'}</span>
      </button>
      <span role="status" className="max-w-48 text-right text-sm text-secondary">
        {state === 'failed' ? 'Copy blocked. Select the text and copy it yourself.' : ''}
      </span>
    </div>
  );
}

type LoadState = 'loading' | 'ready' | 'unavailable' | 'failed';

export default function AgentKeysPage({ endpoint }: { endpoint: string }) {
  const [keys, setKeys] = useState<AgentKey[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [newKey, setNewKey] = useState('');
  const [client, setClient] = useState<ClientId>('claude');

  const applyLoadError = useCallback((cause: unknown) => {
    if (cause instanceof KeyLoadError && cause.status === 503) {
      setLoadState('unavailable');
      return;
    }
    setLoadError(humanizeClientError(cause, 'We could not load your agent keys. Please try again.'));
    setLoadState('failed');
  }, []);

  // Refreshes the list after a change. A failed refresh keeps the last good list on screen.
  const refreshKeys = useCallback(
    () =>
      fetchKeys()
        .then((list) => {
          setKeys(list);
          setLoadState('ready');
        })
        .catch(applyLoadError),
    [applyLoadError]
  );

  useEffect(() => {
    let active = true;
    fetchKeys()
      .then((list) => {
        if (!active) return;
        setKeys(list);
        setLoadState('ready');
      })
      .catch((cause) => active && applyLoadError(cause));
    return () => {
      active = false;
    };
  }, [reloadNonce, applyLoadError]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (creating) return;
    setActionError('');
    setNotice('');
    setCreating(true);
    try {
      const res = await fetch('/api/agent-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await readJsonSafely(res);
      if (!res.ok || !data) throw new Error(responseErrorMessage(data, res.status, 'Could not create the key.'));
      setNewKey(String(data.key));
      setName('');
      await refreshKeys();
    } catch (cause) {
      setActionError(humanizeClientError(cause, 'We could not create the key. Please try again.'));
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(key: AgentKey) {
    if (!window.confirm(`Revoke "${key.name}"? Agents using it stop working right away.`)) return;
    setActionError('');
    setNotice('');
    setRevokingId(key.id);
    try {
      const res = await fetch(`/api/agent-keys/${key.id}`, { method: 'DELETE' });
      const data = await readJsonSafely(res);
      if (!res.ok) throw new Error(responseErrorMessage(data, res.status, 'Could not revoke the key.'));
      setNotice(`Revoked "${key.name}". Agents using it can no longer connect.`);
      await refreshKeys();
    } catch (cause) {
      setActionError(humanizeClientError(cause, 'We could not revoke the key. Please try again.'));
    } finally {
      setRevokingId(null);
    }
  }

  const ready = loadState === 'ready';
  const activeCount = keys.filter((key) => !key.revoked_at).length;
  const atLimit = ready && activeCount >= MAX_ACTIVE_KEYS;
  const snippet = setupSnippet(client, endpoint);

  return (
    <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground">
      <AppNav />
      <main className="mx-auto max-w-3xl px-4 pb-12 sm:px-6">
        <header className="kmc-mint kmc-band">
        <h1>AI agents</h1>
        <p className="mt-3 max-w-2xl text-base text-secondary">
          Give an AI agent a personal key and it can create practice challenges in your account through MCP.
          Agent-created challenges are always private. You choose what to publish.
        </p>
        </header>

        {loadState === 'unavailable' && (
          <div role="alert" className="mt-6 rounded-lg border border-border-subtle bg-surface p-5">
            <h2 className="text-lg font-semibold">Agent keys are not available</h2>
            <p className="mt-1 text-base text-secondary">
              This copy of Keep Me Coding is not connected to an account service, so keys cannot be created or listed.
            </p>
          </div>
        )}

        {loadState === 'failed' && (
          <div role="alert" className="mt-6 flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-base text-foreground">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-status-fail" aria-hidden="true" />
              <span>{loadError}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setLoadState('loading');
                setReloadNonce((n) => n + 1);
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-md border border-control px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Try again
            </button>
          </div>
        )}

        {loadState !== 'unavailable' && (
          <>
            <section className="mt-8 rounded-lg border border-border-subtle bg-surface p-5" aria-labelledby="create-key-heading">
              <h2 id="create-key-heading" className="text-lg font-semibold">Create a key</h2>
              <form onSubmit={handleCreate} className="mt-3" noValidate>
                <label htmlFor="key-name" className="mb-1.5 block text-sm font-medium text-foreground">
                  Key name
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="key-name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setActionError('');
                    }}
                    maxLength={60}
                    required
                    disabled={!ready || atLimit}
                    placeholder="For example, Claude Code on laptop"
                    aria-describedby="key-quota"
                    className="min-h-[44px] min-w-0 flex-1 rounded-md border border-control bg-canvas px-3 text-base text-foreground placeholder:text-secondary focus:border-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={creating || !ready || atLimit || !name.trim()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-brand-primary px-5 text-sm font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                  >
                    {creating && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                    <span>{creating ? 'Creating…' : 'Create key'}</span>
                  </button>
                </div>
                <p id="key-quota" className="mt-2 text-sm text-secondary tabular-nums">
                  {!ready
                    ? 'You can create a key once your key list has loaded.'
                    : atLimit
                      ? `You have ${MAX_ACTIVE_KEYS} active keys, the most allowed. Revoke one below to create another.`
                      : `${activeCount} of ${MAX_ACTIVE_KEYS} active keys used.`}
                </p>
              </form>

              {actionError && (
                <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-status-fail">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{actionError}</span>
                </p>
              )}
              {notice && (
                <p role="status" className="mt-3 flex items-start gap-2 text-sm text-status-pass">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{notice}</span>
                </p>
              )}

              {newKey && (
                <div className="mt-4 rounded-md border border-status-warn bg-canvas p-4" role="region" aria-labelledby="new-key-heading">
                  <h3 id="new-key-heading" className="text-base font-semibold text-foreground">
                    Copy your new key now
                  </h3>
                  <p className="mt-1 text-sm text-foreground">
                    It is shown only once. If you lose it, revoke it and create a new one.
                  </p>
                  <div className="mt-3 flex items-start gap-2">
                    <code className="min-w-0 flex-1 select-all break-all rounded-md border border-border-subtle bg-surface px-3 py-2 font-mono text-sm text-foreground">
                      {newKey}
                    </code>
                    <CopyButton value={newKey} label="Copy key" />
                  </div>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-secondary">
                    <li>Save it in a password manager or as the KEEPCODING_KEY environment variable.</li>
                    <li>Do not paste it into project files, commits, chats or screenshots.</li>
                    <li>Use it in the setup step below in place of &lt;your key&gt;.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => setNewKey('')}
                    className="mt-3 inline-flex min-h-[44px] items-center rounded-md border border-control px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    I saved the key, hide it
                  </button>
                </div>
              )}
            </section>

            <section className="mt-6 rounded-lg border border-border-subtle bg-surface p-5" aria-labelledby="connect-heading">
              <h2 id="connect-heading" className="text-lg font-semibold">Connect your agent</h2>
              <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Agent">
                {CLIENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={client === item.id}
                    onClick={() => setClient(item.id)}
                    className={`min-h-[44px] rounded-md px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      client === item.id ? 'bg-selected font-medium text-foreground underline underline-offset-4' : 'text-secondary hover:bg-surface-hover hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-start gap-2">
                <pre
                  tabIndex={0}
                  aria-label="Setup instructions"
                  className="min-w-0 flex-1 overflow-x-auto rounded-md border border-border-subtle bg-canvas p-3 font-mono text-sm leading-relaxed text-foreground"
                >
                  {snippet}
                </pre>
                <CopyButton value={snippet} label="Copy setup" />
              </div>
              <p className="mt-3 text-sm text-secondary">
                Keep the key out of project files. Each setup above reads it from your user config or an environment variable.
              </p>
              <p className="mt-2 text-sm text-secondary">
                Then ask your agent, for example: &quot;Make me a level 6 Keep Me Coding challenge on race conditions in Go.&quot;
              </p>
            </section>

            <section className="mt-6" aria-labelledby="keys-heading" aria-busy={loadState === 'loading'}>
              <h2 id="keys-heading" className="text-lg font-semibold">Your keys</h2>
              {loadState === 'loading' ? (
                <p role="status" className="mt-3 flex items-center gap-2 text-base text-secondary">
                  <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  <span>Loading your keys…</span>
                </p>
              ) : loadState === 'failed' ? (
                <p className="mt-3 text-base text-secondary">Your keys could not be shown. Use Try again above.</p>
              ) : keys.length === 0 ? (
                <p className="mt-3 text-base text-secondary">You have no agent keys yet. Create one above to connect an agent.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border-subtle rounded-lg border border-border-subtle">
                  {keys.map((key) => (
                    <li key={key.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate text-base font-medium text-foreground">{key.name}</p>
                        <p className="mt-0.5 text-sm text-secondary">
                          <code className="font-mono text-foreground">{key.key_prefix}…</code>
                          {' · '}Created {formatDate(key.created_at)}
                          {' · '}Last used {formatDate(key.last_used_at)}
                        </p>
                      </div>
                      {key.revoked_at ? (
                        <span className="text-sm text-secondary">Revoked {formatDate(key.revoked_at)}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRevoke(key)}
                          disabled={revokingId === key.id}
                          className="inline-flex min-h-[44px] items-center self-start rounded-md border border-control px-4 text-sm font-medium text-status-fail transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-auto"
                        >
                          {revokingId === key.id ? 'Revoking…' : 'Revoke'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
