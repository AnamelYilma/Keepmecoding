import Link from 'next/link';
import { ArrowRight, KeyRound, Lock, Terminal } from 'lucide-react';
import styles from './landing.module.css';

const STEPS = [
  {
    number: '01',
    title: 'Generate a key',
    text: 'Sign in, open MCP, and create a personal key. It is shown once and stored only as a hash.',
    icon: KeyRound,
  },
  {
    number: '02',
    title: 'Connect your agent',
    text: 'Paste one setup command into Claude Code, Cursor, Codex, or another MCP client.',
    icon: Terminal,
  },
  {
    number: '03',
    title: 'Ask in chat',
    text: 'Tell your agent what to practice. It saves a private challenge and returns the link to open it.',
    icon: Lock,
  },
];

const TOOL_FLOW = [
  { tool: 'list_my_challenges', note: 'Checks your existing topics so it does not repeat them.' },
  { tool: 'get_challenge_format', note: 'Reads the exact rules for your track, level, and language.' },
  { tool: 'create_challenge', note: 'Validates and saves a private challenge, then returns the link.' },
];

export default function McpSection() {
  return (
    <section id="mcp" className={styles.mcp} aria-labelledby="mcp-heading">
      <div className={styles.wrap}>
        <div className={styles.mcpGrid}>
          <div className={styles.mcpIntro}>
            <p className={styles.mcpLabel}>MCP / Model Context Protocol</p>
            <h2 id="mcp-heading">Bring your own AI agent</h2>
            <p className={styles.mcpLead}>
              MCP lets an AI coding tool connect straight to your Keep Me Coding account. Ask for a challenge in your
              chat and open it ready to solve here, without copying and pasting prompts.
            </p>
            <p className={styles.mcpSafety}>
              Agent-created challenges are always private. Your agent cannot read solutions, edit, delete, or publish
              anything without you.
            </p>
            <div className={styles.mcpActions}>
              <Link href="/mcp" className={styles.mcpBtn}>
                <span>Open MCP guide</span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/challenges/create" className={styles.mcpLink}>
                Use copy and paste instead
              </Link>
            </div>
          </div>

          <div className={styles.mcpPanel} aria-label="Example MCP tool flow">
            <div className={styles.mcpPanelBar}>
              <span className={styles.mcpEndpoint}>POST /api/mcp</span>
              <span className={styles.mcpMeta}>Streamable HTTP</span>
            </div>
            <div className={styles.mcpPrompt}>
              <span className={styles.mcpPromptRole}>You</span>
              <p>&quot;Make me a level 6 Go challenge on race conditions.&quot;</p>
            </div>
            <ol className={styles.mcpTools}>
              {TOOL_FLOW.map((item) => (
                <li key={item.tool}>
                  <code>{item.tool}</code>
                  <span>{item.note}</span>
                </li>
              ))}
            </ol>
            <p className={styles.mcpResult}>
              <span>Result</span>
              <code>Saved as a private challenge. Open it: /challenges/&lt;id&gt;</code>
            </p>
          </div>
        </div>

        <ol className={styles.mcpSteps}>
          {STEPS.map(({ number, title, text, icon: Icon }) => (
            <li key={number}>
              <div className={styles.mcpStepHead}>
                <span className="kmc-display">{number}</span>
                <Icon size={20} aria-hidden="true" />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
