'use client';

import { useEffect, useRef, useState } from 'react';
import { CODE_LINES } from './codeLines';
import { PORTRAIT } from './portrait';
import styles from './landing.module.css';

const COLS = 150;
const ROWS = 86;
const LETTERS = CODE_LINES.join('').replace(/\s/g, '');

const TALK = [
  { question: 'What is the length of an empty list?', answers: ['0', '1', 'undefined'], correct: 0, hint: 'Count the items in []. How many did you touch?' },
  { question: 'Then what is 0 divided by 0?', answers: ['0', 'Infinity', 'NaN'], correct: 2, hint: 'Try it in a console. JavaScript has a name for this.' },
  { question: 'So what should average() check first?', answers: ['that scores is sorted', 'that scores has items', 'that total is positive'], correct: 1, hint: 'Which input broke it?' },
];

/** Draws the face in letters. A wave above zero lights a ring that travels from his lips. */
function drawPortrait(canvas: HTMLCanvasElement, wave: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const cw = w / COLS;
  const ch = h / ROWS;
  if (canvas.width !== Math.round(w * d)) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = `500 ${(ch * 1.12).toFixed(2)}px ${getComputedStyle(canvas).getPropertyValue('--font-geist-mono') || 'monospace'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < COLS * ROWS; i++) {
    const level = Number(PORTRAIT[i]);
    if (!level) continue;
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    const lit = wave >= 0 && Math.abs(Math.hypot(c - 98, (r - 65) * 1.67) - wave) < 9;
    const alpha = lit ? 1 : 0.05 + (level / 9) ** 1.35 * 0.95;
    ctx.fillStyle = lit ? '#88bda4' : '#f4f4f5';
    ctx.globalAlpha = alpha * 0.3; // a faint cell behind each letter gives the face its tone
    ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    ctx.globalAlpha = alpha;
    ctx.fillText(LETTERS[(i * 7 + r * 13) % LETTERS.length], (c + 0.5) * cw, (r + 0.5) * ch);
  }
  ctx.globalAlpha = 1;
}

export default function JudgeDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const repliesRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const [turn, setTurn] = useState(0);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => drawPortrait(canvas, -1);
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(rafRef.current);
      removeEventListener('resize', fit);
    };
  }, []);

  function ripple() {
    const canvas = canvasRef.current;
    if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    cancelAnimationFrame(rafRef.current);
    let from = 0;
    const step = (now: number) => {
      from ||= now;
      const t = (now - from) / 900;
      drawPortrait(canvas, t < 1 ? t * 130 : -1);
      if (t < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }

  const step = TALK[turn];
  function answer(index: number) {
    if (step && index !== step.correct) {
      setHint(step.hint);
      return;
    }
    setTurn(step ? turn + 1 : 0);
    setHint('');
    ripple();
    repliesRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }

  return (
    <section id="judge" className={styles.judge}>
      <canvas ref={canvasRef} className={styles.portrait} role="img" aria-label="The thinker's face, drawn in characters of code" />
      <div className={styles.ask}>
        <h2>The judge answers with a question</h2>
        <pre className={styles.snippet}>
          average([]){'  '}<span>{'// returned NaN'}</span>{'\n'}return total / scores.length;
        </pre>
        <p className={styles.question} aria-live="polite">{step ? step.question : 'You found the bug. I only asked.'}</p>
        <div ref={repliesRef} className={styles.replies}>
          {(step ? step.answers : ['Ask me again']).map((text, i) => (
            <button key={i} type="button" onClick={() => answer(i)}>{text}</button>
          ))}
        </div>
        <p className={styles.hint} role="status">{hint}</p>
      </div>
    </section>
  );
}
