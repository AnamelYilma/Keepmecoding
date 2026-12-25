'use client';

import { useState } from 'react';
import Link from 'next/link';
import styles from './landing.module.css';

const CALLS = [
  {
    tool: 'list_my_challenges',
    scope: 'read',
    what: 'Checks your titles so the next challenge does not repeat a topic.',
    output: '[{ title: "Fix expired tokens", language: "TypeScript", level: 4 }]',
  },
  {
    tool: 'get_challenge_format',
    scope: 'read',
    what: 'Reads the exact format for your track, level, type, and language.',
    output: 'track: 8 · level: 6 · type: Fix Bug · language: Go',
  },
  {
    tool: 'create_challenge',
    scope: 'private',
    what: 'Checks every tag and file, saves it privately, returns the link.',
    output: 'Saved as a private challenge. Open it: /challenges/f4a2...91c',
  },
];

const PROMPTS = [
  'Make me a level 6 Go challenge on race conditions.',
  'Create a level 3 TypeScript challenge on expired JWT tokens.',
  'Build a level 4 Python challenge for parsing messy CSV rows.',
];

export default function McpSection() {
  const [activePrompt, setActivePrompt] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const current = CALLS[activeStep];

  return (
    <section id="mcp" className={styles.mcp} aria-labelledby="mcp-heading">
      <div className={styles.wrap}>
        <h2 id="mcp-heading">Ask your AI. Solve it here.</h2>
        <p className={styles.mcpLead}>
          Connect Claude Code, Antigravity, Cursor, Codex, or VS Code with MCP. Your agent saves private challenges straight to your account.
        </p>

        <div className={styles.mcpPromptLine}>
          <span className={styles.mcpCaret} aria-hidden="true">&gt;</span>
          <button
            type="button"
            className={styles.mcpPromptText}
            onClick={() => {
              setActivePrompt((i) => (i + 1) % PROMPTS.length);
              setActiveStep(0);
            }}
            aria-label="Switch example prompt"
          >
            &quot;{PROMPTS[activePrompt]}&quot;
          </button>
          <span className={styles.mcpCursor} aria-hidden="true" />
        </div>

        <ol className={styles.mcpRows} aria-label="MCP tool calls">
          {CALLS.map((call, index) => {
            const active = index === activeStep;
            return (
              <li key={call.tool} className={active ? styles.mcpRowActive : undefined}>
                <button
                  type="button"
                  onClick={() => setActiveStep(index)}
                  aria-pressed={active}
                >
                  <code>{call.tool}</code>
                  <span>{call.what}</span>
                  <em>{call.scope}</em>
                </button>
              </li>
            );
          })}
        </ol>

        <p className={styles.mcpOut} role="status" aria-live="polite">
          <span>{current.tool}</span>
          <code>{current.output}</code>
        </p>

        <div className={styles.mcpFoot}>
          <Link href="/mcp" className={styles.mcpGo}>
            Set up MCP
          </Link>
          <p>Always private. Your agent cannot read solutions, edit, delete, or publish.</p>
        </div>
      </div>
    </section>
  );
}
