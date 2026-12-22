'use client';

import { useState } from 'react';
import { navigateTabs } from './tabNavigation';
import Link from 'next/link';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { copyText } from '@/lib/clipboard';

type McpClientId = 'claude' | 'cursor' | 'codex';

const CLIENTS: Record<McpClientId, { label: string; command: string }> = {
  claude: {
    label: 'Claude Code',
    command: 'claude mcp add --transport http --scope user keepcoding https://keepmecoding.ethiodeploy.app/api/mcp --header "Authorization: Bearer <key>"',
  },
  cursor: {
    label: 'Cursor',
    command: '{\n  "mcpServers": {\n    "keepcoding": {\n      "url": "https://keepmecoding.ethiodeploy.app/api/mcp",\n      "headers": { "Authorization": "Bearer ${env:KEEPCODING_KEY}" }\n    }\n  }\n}',
  },
  codex: {
    label: 'Codex',
    command: '[mcp_servers.keepcoding]\nurl = "https://keepmecoding.ethiodeploy.app/api/mcp"\nbearer_token_env_var = "KEEPCODING_KEY"',
  },
};

const MCP_TOOLS = ['get_challenge_format', 'create_challenge', 'list_my_challenges'];

export default function McpFeatureSection() {
  const [client, setClient] = useState<McpClientId>('claude');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const active = CLIENTS[client];

  async function handleCopy() {
    if (await copyText(active.command)) {
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } else {
      setCopyState('failed');
    }
  }

  const tabClass = (selected: boolean) =>
    `min-h-[44px] rounded-md px-3 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
      selected ? 'bg-brand-primary font-semibold text-brand-primary-foreground' : 'text-secondary hover:bg-surface-hover hover:text-foreground'
    }`;

  return (
    <section id="mcp" className="scroll-mt-20 border-b border-border-subtle bg-surface">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-5">
          <span className="block font-mono text-xs uppercase tracking-[0.16em] text-brand-primary">04 // MCP Agent Sync</span>
          <h2 className="mt-3 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
            Push drills straight from your coding agent.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-secondary">
            Connect Claude Code, Cursor, or Codex over HTTP so your agent creates private challenges inside your account.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-brand-primary">
            {MCP_TOOLS.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
          <Link
            href="/settings/agents"
            className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs font-semibold text-brand-primary hover:text-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span>Create Personal Agent Key</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border border-control bg-surface lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
            <div className="flex flex-wrap gap-1" role="tablist" onKeyDown={navigateTabs} aria-label="Choose your agent">
              {(Object.keys(CLIENTS) as McpClientId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`agent-tab-${id}`}
                  aria-controls="agent-panel"
                  aria-selected={client === id}
                  tabIndex={client === id ? 0 : -1}
                  onClick={() => {
                    setClient(id);
                    setCopyState('idle');
                  }}
                  className={tabClass(client === id)}
                >
                  {CLIENTS[id].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-control px-3 text-sm text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {copyState === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copyState === 'copied' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <pre
            id="agent-panel"
            role="tabpanel"
            aria-labelledby={`agent-tab-${client}`}
            tabIndex={0}
            aria-label={`${active.label} setup`}
            className="mx-3 my-4 overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-canvas p-4 font-mono text-sm text-brand-primary leading-relaxed"
          >
            <code className="select-all">{active.command}</code>
          </pre>
          <p role="status" className="min-h-0 px-4 pb-3 text-sm text-secondary">
            {copyState === 'failed'
              ? 'Your browser blocked copying. Select the text above and copy it yourself.'
              : client === 'claude'
                ? 'Replace <key> with the agent key you create in settings.'
                : 'Set KEEPCODING_KEY to the agent key you create in settings.'}
          </p>
        </div>
      </div>
    </section>
  );
}
