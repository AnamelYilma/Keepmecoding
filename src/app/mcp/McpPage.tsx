'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Terminal,
} from 'lucide-react';
import AppNav from '@/components/navigation/AppNav';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { copyText } from '@/lib/clipboard';
import { ManualCopyFallback } from '@/components/common/ManualCopyFallback';

interface AgentKey {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

type ClientId = 'claude' | 'antigravity' | 'cursor' | 'codex' | 'vscode' | 'other';

const CLIENTS: { id: ClientId; label: string }[] = [
  { id: 'claude', label: 'Claude Code' },
  { id: 'antigravity', label: 'Antigravity' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'codex', label: 'Codex' },
  { id: 'vscode', label: 'VS Code' },
  { id: 'other', label: 'Other' },
];

const EXAMPLE_PROMPTS = [
  {
    label: 'Go · Level 6',
    prompt: 'Make me a level 6 Keep Me Coding challenge on race conditions in Go.',
  },
  {
    label: 'TypeScript · Level 3',
    prompt: 'Create a level 3 TypeScript challenge about checking expired JWT tokens.',
  },
  {
    label: 'Python · Level 4',
    prompt: 'Build a level 4 Python challenge for parsing messy CSV rows safely.',
  },
];

const TOOLS = [
  {
    name: 'list_my_challenges',
    access: 'Read only',
    summary: 'Lists your own challenge titles and details (newest first) so your agent avoids repeating topics.',
  },
  {
    name: 'get_challenge_format',
    access: 'Read only',
    summary: 'Returns the exact instructions and tagged format for your chosen track, level, type, and language.',
  },
  {
    name: 'create_challenge',
    access: 'Creates private',
    summary: 'Checks the challenge format, saves it privately in your account, and returns a link to open it.',
  },
];

const LIMITS = [
  'Always saved as private. You decide if and when to publish.',
  'Up to 5 active keys per account and 20 new challenges per hour.',
  'Cannot read reference solutions, practice history, or your code.',
  'Cannot edit, delete, or publish existing challenges.',
  'Cannot submit code to the judge.',
  'get_challenge_format supports TypeScript, JavaScript, Python, Go, Rust, PHP, and SQL (not HTML/CSS).',
];

const MAX_ACTIVE_KEYS = 5;

function setupSnippet(client: ClientId, endpoint: string): string {
  switch (client) {
    case 'claude':
      return `# User scope keeps the key in your home config, out of project files
claude mcp add --transport http --scope user keepcoding ${endpoint} --header "Authorization: Bearer <your key>"`;
    case 'antigravity':
      return `{
  "mcpServers": {
    "keepcoding": {
      "serverUrl": "${endpoint}",
      "headers": { "Authorization": "Bearer <your key>" }
    }
  }
}`;
    case 'cursor':
      return `// ~/.cursor/mcp.json (set KEEPCODING_KEY in your shell profile)
{
  "mcpServers": {
    "keepcoding": {
      "url": "${endpoint}",
      "headers": { "Authorization": "Bearer \${env:KEEPCODING_KEY}" }
    }
  }
}`;
    case 'codex':
      return `# ~/.codex/config.toml (set KEEPCODING_KEY in your shell profile)
[mcp_servers.keepcoding]
url = "${endpoint}"
bearer_token_env_var = "KEEPCODING_KEY"`;
    case 'vscode':
      return `// VS Code user mcp.json
{
  "inputs": [
    { "type": "promptString", "id": "keepcoding-key", "description": "Keep Me Coding key", "password": true }
  ],
  "servers": {
    "keepcoding": {
      "type": "http",
      "url": "${endpoint}",
      "headers": { "Authorization": "Bearer \${input:keepcoding-key}" }
    }
  }
}`;
    default:
      return `Server URL: ${endpoint}
Transport: Streamable HTTP
Header: Authorization: Bearer <your key>

# For stdio-only clients, bridge with mcp-remote:
npx -y mcp-remote ${endpoint} --header "Authorization: Bearer <your key>"`;
  }
}

function clientNote(client: ClientId): string {
  switch (client) {
    case 'claude':
      return 'Run this once in your terminal. It saves the server in your user config instead of your repository.';
    case 'antigravity':
      return 'In Antigravity, open the agent panel menu (…), then MCP Servers, Manage MCP Servers, View raw config. The file is ~/.gemini/config/mcp_config.json. If it already lists servers, add only the keepcoding part. Replace <your key> with your key, and keep this file private.';
    case 'cursor':
      return 'Set KEEPCODING_KEY in your shell profile (or in Windows Environment Variables), then restart Cursor.';
    case 'codex':
      return 'Set KEEPCODING_KEY in your shell profile (or in Windows Environment Variables), then reload Codex.';
    case 'vscode':
      return 'VS Code asks for your key when starting the server and keeps it out of your project files.';
    default:
      return 'Any MCP client that supports Streamable HTTP and Bearer headers works directly.';
  }
}

class KeyLoadError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function fetchKeys(): Promise<AgentKey[]> {
  const res = await fetch('/api/agent-keys', { cache: 'no-store' });
  const data = await readJsonSafely(res);
  if (!res.ok || !data) {
    throw new KeyLoadError(responseErrorMessage(data, res.status, 'Could not load agent keys.'), res.status);
  }
  return (data.keys as AgentKey[]) ?? [];
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Never';
}

function CopyButton({
  value,
  label,
  light = false,
  onFallback,
}: {
  value: string;
  label: string;
  light?: boolean;
  onFallback?: (text: string) => void;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(value)) {
          setState('copied');
          setTimeout(() => setState('idle'), 1500);
        } else {
          setState('failed');
          onFallback?.(value);
        }
      }}
      className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
        light
          ? 'border-[#09090b] text-[#09090b] hover:bg-[#09090b]/10 focus-visible:ring-[#09090b]'
          : 'border-control text-foreground hover:bg-surface-hover focus-visible:ring-brand-primary'
      }`}
      aria-label={label}
    >
      {state === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span>{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select text' : 'Copy'}</span>
    </button>
  );
}

function Step({
  id,
  number,
  title,
  text,
  light,
  children,
}: {
  id: string;
  number: number;
  title: string;
  text: string;
  light?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={light ? 'bg-[#f4f4f5] text-[#09090b]' : 'bg-canvas text-foreground'}>
      <div className="mx-auto grid max-w-[1600px] gap-x-16 gap-y-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:px-12 lg:py-20">
        <div>
          <span
            aria-hidden="true"
            className={`kmc-display block text-[7rem] leading-[0.8]! max-lg:text-[5rem] ${light ? '' : 'text-brand-primary'}`}
          >
            {number}
          </span>
          <h2 className="mt-5 text-[2rem]!">{title}</h2>
          <p className={`mt-3 max-w-[36ch] text-lg ${light ? 'text-[#27272a]' : 'text-secondary'}`}>{text}</p>
        </div>
        <div
          className={`min-w-0 ${
            light
              ? ''
              : 'border border-t-4 border-border-subtle border-t-brand-primary bg-surface p-5 sm:p-8'
          }`}
        >
          {children}
        </div>
      </div>
    </section>
  );
}

type LoadState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'failed';

export default function McpPage({
  endpoint,
  initialUser,
  supabaseConfigured,
}: {
  endpoint: string;
  initialUser: { id: string; email?: string; name: string } | null;
  supabaseConfigured: boolean;
}) {
  const isSignedIn = Boolean(initialUser);
  const canManageKeys = isSignedIn && supabaseConfigured;

  const [keys, setKeys] = useState<AgentKey[]>([]);
  const [loadState, setLoadState] = useState<LoadState>(
    !supabaseConfigured ? 'unavailable' : isSignedIn ? 'loading' : 'idle'
  );
  const [loadError, setLoadError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [newKey, setNewKey] = useState('');
  const [client, setClient] = useState<ClientId>('claude');
  const [manualCopy, setManualCopy] = useState<{ label: string; text: string } | null>(null);

  const applyLoadError = useCallback((cause: unknown) => {
    if (cause instanceof KeyLoadError && cause.status === 503) {
      setLoadState('unavailable');
      return;
    }
    setLoadError(humanizeClientError(cause, 'We could not load your keys. Please try again.'));
    setLoadState('failed');
  }, []);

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
    if (!canManageKeys) return;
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
  }, [canManageKeys, reloadNonce, applyLoadError]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (creating || !canManageKeys) return;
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

  const navSteps = [
    { id: 'create-key', title: 'Create a key', hint: isSignedIn ? 'Get your personal token' : 'Sign in first', icon: KeyRound },
    { id: 'connect-agent', title: 'Connect your agent', hint: 'Paste one setup command', icon: Terminal },
    { id: 'ask-agent', title: 'Ask for a challenge', hint: 'Try a prompt and open it', icon: Lock },
  ];

  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col overflow-x-clip bg-canvas font-sans text-foreground">
      <AppNav user={initialUser} />

      <main className="flex-1">
        <header className="kmc-mint">
          <div className="mx-auto max-w-[1600px] px-4 pb-8 pt-4 sm:px-6 lg:px-12 lg:pb-12">
            <Link
              href={isSignedIn ? '/challenges' : '/'}
              className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
            >
              <ArrowLeft size={18} aria-hidden="true" />
              {isSignedIn ? 'All challenges' : 'Home'}
            </Link>
            <p className="mt-4 font-mono text-sm font-medium uppercase tracking-wider text-[#09090b]">
              MCP / Model Context Protocol
            </p>
            <h1 className="mt-2">Connect your AI agent</h1>
            <p className="mt-3 max-w-[54ch] text-lg">
              MCP lets an AI coding tool talk straight to your Keep Me Coding account and save private practice
              challenges for you. No copying and pasting needed.
            </p>

            <div className="mt-6 flex flex-col gap-2 border-2 border-[#09090b] bg-[#88bda4] p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#09090b]">
                  Server URL (Streamable HTTP)
                </span>
                <code className="block overflow-x-auto font-mono text-sm font-semibold text-[#09090b] sm:text-base">
                  {endpoint}
                </code>
              </div>
              <CopyButton
                value={endpoint}
                label="Copy MCP server URL"
                light
                onFallback={(text) => setManualCopy({ label: 'MCP server URL', text })}
              />
            </div>

            <nav aria-label="Setup steps" className="mt-8">
              <ol className="grid gap-x-8 md:grid-cols-3">
                {navSteps.map((step, index) => (
                  <li key={step.id}>
                    <a
                      href={`#${step.id}`}
                      className="flex min-h-16 items-center gap-4 border-t-2 border-[#09090b] py-3 hover:bg-[#09090b]/10"
                    >
                      <span className="grid size-10 shrink-0 place-items-center bg-[#09090b] text-lg font-bold text-[#f4f4f5]">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-lg font-semibold">{step.title}</span>
                        <span className="block text-secondary">{step.hint}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </header>

        {manualCopy && (
          <div className="mx-auto max-w-[1600px] px-4 pt-6 sm:px-6 lg:px-12">
            <ManualCopyFallback label={manualCopy.label} text={manualCopy.text} onClose={() => setManualCopy(null)} />
          </div>
        )}

        <Step
          id="create-key"
          number={1}
          title="Create a key"
          text="Give each AI tool its own key. We store only a SHA-256 hash, so you can revoke any key anytime."
        >
          {loadState === 'unavailable' ? (
            <div role="alert" className="space-y-2">
              <h3 className="text-xl font-semibold">Agent keys are not available right now</h3>
              <p className="text-secondary">
                This copy of Keep Me Coding is not connected to an account database, so keys cannot be created or
                listed. You can still use the copy-and-paste prompt flow.
              </p>
              <Link
                href="/challenges/create"
                className="mt-3 inline-flex min-h-12 items-center gap-2 border border-control px-5 font-medium hover:bg-surface-hover"
              >
                <span>Open Create challenge</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : !isSignedIn ? (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold">Sign in to generate your MCP key</h3>
              <p className="max-w-[54ch] text-secondary">
                Your key links an AI agent directly to your private challenges. Create a free account or sign in, and
                you will come right back to this page.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/login?next=/mcp"
                  className="inline-flex min-h-12 items-center gap-2 bg-brand-primary px-6 font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover"
                >
                  <span>Sign in to create a key</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link
                  href="/signup?next=/mcp"
                  className="inline-flex min-h-12 items-center border border-control px-6 font-medium text-foreground hover:bg-surface-hover"
                >
                  Create an account
                </Link>
              </div>
            </div>
          ) : (
            <>
              {loadState === 'failed' && (
                <div role="alert" className="mb-5 flex flex-col gap-3 border-l-4 border-[#ee4b10] bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-start gap-2 text-foreground">
                    <AlertCircle size={18} className="mt-0.5 shrink-0 text-status-fail" aria-hidden="true" />
                    <span>{loadError}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadState('loading');
                      setReloadNonce((n) => n + 1);
                    }}
                    className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center border border-control px-4 text-sm font-medium hover:bg-surface-hover"
                  >
                    Try again
                  </button>
                </div>
              )}

              <form onSubmit={handleCreate} noValidate>
                <label htmlFor="mcp-key-name" className="mb-2 block font-medium">
                  Name this key
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="mcp-key-name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setActionError('');
                    }}
                    maxLength={60}
                    required
                    disabled={!ready || atLimit}
                    placeholder="For example: Claude Code on laptop"
                    aria-describedby="mcp-key-quota"
                    className="min-h-12 min-w-0 flex-1 border border-control bg-canvas px-3.5 text-base text-foreground placeholder:text-secondary focus:border-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={creating || !ready || atLimit || !name.trim()}
                    className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 bg-brand-primary px-6 font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creating && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                    <span>{creating ? 'Creating…' : 'Generate key'}</span>
                  </button>
                </div>
                <p id="mcp-key-quota" className="mt-2.5 text-sm text-secondary tabular-nums">
                  {!ready
                    ? 'You can generate a key once your key list finishes loading.'
                    : atLimit
                      ? `You have ${MAX_ACTIVE_KEYS} active keys (the maximum). Revoke one below to create another.`
                      : `${activeCount} of ${MAX_ACTIVE_KEYS} active keys used.`}
                </p>
              </form>

              {actionError && (
                <p role="alert" className="mt-4 flex items-start gap-2 border-l-4 border-[#ee4b10] pl-3 text-sm text-status-fail">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{actionError}</span>
                </p>
              )}
              {notice && (
                <p role="status" className="mt-4 flex items-start gap-2 text-sm text-status-pass">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{notice}</span>
                </p>
              )}

              {newKey && (
                <div className="mt-5 border-2 border-status-warn bg-canvas p-4 sm:p-5" role="region" aria-labelledby="new-key-heading">
                  <h3 id="new-key-heading" className="text-lg font-semibold">
                    Copy your new key now
                  </h3>
                  <p className="mt-1 text-sm text-secondary">
                    It is shown only once. If you lose it, revoke it and generate a new one.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
                    <code className="min-w-0 flex-1 select-all break-all border border-border-subtle bg-surface px-3 py-2.5 font-mono text-sm text-foreground">
                      {newKey}
                    </code>
                    <CopyButton
                      value={newKey}
                      label="Copy new MCP key"
                      onFallback={(text) => setManualCopy({ label: 'Your new MCP key', text })}
                    />
                  </div>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-secondary">
                    <li>Save it in a password manager or as the <code className="font-mono text-foreground">KEEPCODING_KEY</code> environment variable.</li>
                    <li>Do not commit it to git or paste it into public chats or screenshots.</li>
                    <li>Use it in Step 2 in place of <code className="font-mono text-foreground">&lt;your key&gt;</code>.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => setNewKey('')}
                    className="mt-4 inline-flex min-h-11 cursor-pointer items-center border border-control px-4 text-sm font-medium hover:bg-surface-hover"
                  >
                    I saved the key, hide it
                  </button>
                </div>
              )}

              <div className="mt-8 border-t border-border-subtle pt-6" aria-labelledby="your-keys-heading" aria-busy={loadState === 'loading'}>
                <h3 id="your-keys-heading" className="text-lg font-semibold">Your keys</h3>
                {loadState === 'loading' ? (
                  <p role="status" className="mt-3 flex items-center gap-2 text-secondary">
                    <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>Loading your keys…</span>
                  </p>
                ) : loadState === 'failed' ? (
                  <p className="mt-3 text-secondary">Your keys could not be shown. Use Try again above.</p>
                ) : keys.length === 0 ? (
                  <p className="mt-3 text-secondary">No keys yet. Generate your first key above.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-border-subtle border border-border-subtle bg-canvas">
                    {keys.map((key) => (
                      <li key={key.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{key.name}</p>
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
                            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center self-start border border-control px-4 text-sm font-medium text-status-fail hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
                          >
                            {revokingId === key.id ? 'Revoking…' : 'Revoke'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </Step>

        <Step
          id="connect-agent"
          number={2}
          title="Connect your agent"
          text="Pick your tool and copy the setup snippet. Keep your key in your user config or environment variable, not inside project files."
          light
        >
          <div className="flex flex-wrap gap-2" role="group" aria-label="AI client">
            {CLIENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={client === item.id}
                onClick={() => setClient(item.id)}
                className={`min-h-11 cursor-pointer border border-[#09090b] px-4 text-sm font-semibold transition-colors ${
                  client === item.id
                    ? 'bg-[#09090b] text-[#f4f4f5]'
                    : 'bg-transparent text-[#09090b] hover:bg-[#09090b]/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-4 border-2 border-[#09090b] bg-[#09090b] text-[#f4f4f5]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3f3f46] px-4 py-2.5">
              <span className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                {CLIENTS.find((c) => c.id === client)?.label} setup
              </span>
              <CopyButton
                value={snippet}
                label={`Copy ${CLIENTS.find((c) => c.id === client)?.label} setup`}
                onFallback={(text) => setManualCopy({ label: 'MCP setup snippet', text })}
              />
            </div>
            <pre
              tabIndex={0}
              aria-label="Setup instructions"
              className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-[#f4f4f5]"
            >
              {snippet}
            </pre>
          </div>

          <p className="mt-4 text-base text-[#27272a]">{clientNote(client)}</p>
        </Step>

        <Step
          id="ask-agent"
          number={3}
          title="Ask for a challenge"
          text="Start a chat in your connected agent and try one of these prompts. It will save the challenge privately and send you a link."
        >
          <ul className="divide-y divide-border-subtle border border-border-subtle bg-canvas">
            {EXAMPLE_PROMPTS.map((item) => (
              <li key={item.prompt} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="block font-mono text-xs uppercase tracking-wider text-brand-primary">
                    {item.label}
                  </span>
                  <p className="mt-1 text-base text-foreground">&quot;{item.prompt}&quot;</p>
                </div>
                <CopyButton
                  value={item.prompt}
                  label={`Copy prompt: ${item.label}`}
                  onFallback={(text) => setManualCopy({ label: 'Example prompt', text })}
                />
              </li>
            ))}
          </ul>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-lg font-semibold">3 tools your agent can use</h3>
              <ul className="mt-3 divide-y divide-border-subtle border border-border-subtle bg-canvas">
                {TOOLS.map((tool) => (
                  <li key={tool.name} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="font-mono text-sm font-semibold text-brand-primary">{tool.name}</code>
                      <span className="font-mono text-xs text-secondary">{tool.access}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-secondary">{tool.summary}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-semibold">Limits and privacy</h3>
              <ul className="mt-3 list-disc space-y-2 border border-border-subtle bg-canvas p-4 pl-8 text-sm text-secondary">
                {LIMITS.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href={isSignedIn ? '/challenges?tab=mine' : '/challenges'}
                  className="inline-flex min-h-11 items-center gap-2 border border-control px-4 text-sm font-medium hover:bg-surface-hover"
                >
                  <span>{isSignedIn ? 'Open my challenges' : 'Browse challenges'}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href="/challenges/create"
                  className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-secondary underline underline-offset-4 hover:text-foreground"
                >
                  Create without MCP
                </Link>
              </div>
            </div>
          </div>
        </Step>
      </main>
    </div>
  );
}
