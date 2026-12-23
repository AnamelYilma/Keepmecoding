'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { CODE_LINES } from './codeLines';
import styles from './landing.module.css';

const LANES = 9;
const TEXT = CODE_LINES.join('   ');
const GLYPH = 64;

type Point = [x: number, y: number, angle: number, spread: number];

/** Loose code passes through the thinker's head and reaches the laptop in order. */
function startThoughts(canvas: HTMLCanvasElement, img: HTMLImageElement, pitch: HTMLElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const font = getComputedStyle(canvas).getPropertyValue('--font-geist-mono') || 'monospace';
  const chars = [...new Set(TEXT)];
  const offsets = new Map(chars.map((c, i) => [c, i * GLYPH]));
  const sheet = document.createElement('canvas');
  let density = 1;
  let points: Point[] = [];
  let lengths: number[] = [];

  // A smooth path sampled once per resize.
  function layout() {
    density = Math.min(devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * density;
    canvas.height = h * density;
    const s = img.clientWidth / 736;
    const ox = w - 736 * s;
    const oy = h - 736 * s;
    const at = (a: number, b: number): [number, number] => [ox + a * s, oy + b * s];
    const [hx, hy] = at(240, 150);
    // The stream may cross "Think", never the text below it.
    const top = canvas.getBoundingClientRect().top;
    const phone = innerWidth <= 600;
    const floor = phone ? h : pitch.getBoundingClientRect().top - top - 6;
    const roof = phone ? pitch.getBoundingClientRect().bottom - top + 6 : 80;
    const lane = Math.min(1, (floor - roof) / (12.5 * 28 * s));
    const fit = (y: number, size: number) => Math.max(roof + size * 6, Math.min(floor - size * 6, y));
    const knots = [
      [-60, fit(hy + 70 * s, 28 * s * lane), 28 * s * lane],
      [ox * 0.5, fit(hy - 10 * s, 25 * s * lane), 25 * s * lane],
      [hx - 90 * s, fit(hy + 30 * s, 14 * s), 14 * s],
      [hx, hy, 9 * s],
      [...at(380, 105), 8 * s],
      [...at(500, 62), 10 * s],
      [...at(610, 130), 9 * s],
      [...at(668, 250), 7 * s],
      [...at(690, 360), 6 * s],
    ];
    points = [];
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[Math.max(0, i - 1)];
      const b = knots[i];
      const c = knots[i + 1];
      const e = knots[Math.min(knots.length - 1, i + 2)];
      for (let j = 0; j < 60; j++) {
        const t = j / 60;
        const f = (n: number) =>
          0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t ** 3);
        points.push([f(0), f(1), 0, f(2)]);
      }
    }
    for (let i = 0; i < points.length - 1; i++) {
      points[i][2] = Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]);
    }
    points.pop();
    lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    // Letters are drawn once, then stamped: far cheaper than fillText per frame.
    sheet.width = GLYPH * chars.length;
    sheet.height = GLYPH;
    const g = sheet.getContext('2d');
    if (!g) return;
    g.fillStyle = '#f4f4f5';
    g.font = `500 48px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    chars.forEach((c, i) => g.fillText(c, (i + 0.5) * GLYPH, GLYPH / 2));
  }

  function draw(time: number) {
    if (!ctx || !points.length) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const end = lengths[lengths.length - 1];
    for (let l = 0; l < LANES; l++) {
      const off = l - (LANES - 1) / 2;
      const shift = (time * (0.9 + (l % 3) * 0.18)) / 170;
      // Stepping n backwards keeps letters in reading order while they move toward the laptop.
      let n = Math.floor(shift);
      let i = 0;
      let dist = (shift % 1) * points[0][3] * 0.62;
      while (dist < end) {
        while (lengths[i + 1] < dist) i++;
        const p = points[i];
        const gap = Math.max(5, p[3]);
        const q = l * l * 97 + l * 41 - n--;
        const ch = TEXT[((q % TEXT.length) + TEXT.length) % TEXT.length];
        if (ch !== ' ') {
          const over = dist - lengths[i];
          const cos = Math.cos(p[2]);
          const sin = Math.sin(p[2]);
          const o = off * gap * 1.12 + Math.sin(i * 0.03 + l * 0.22 + time / 1400) * p[3] * Math.max(0, 1 - i / 170) * 0.9;
          const k = (gap * 1.02 * density) / 48;
          ctx.setTransform(cos * k, sin * k, -sin * k, cos * k, (p[0] + cos * over - sin * o) * density, (p[1] + sin * over + cos * o) * density);
          ctx.drawImage(sheet, offsets.get(ch) ?? 0, 0, GLYPH, GLYPH, -GLYPH / 2, -GLYPH / 2, GLYPH, GLYPH);
        }
        dist += gap * 0.63;
      }
    }
  }

  let raf = 0;
  let previous = 0;
  let stopped = false;
  // 30 frames a second is plenty for drifting text and halves the work.
  const loop = (now: number) => {
    if (now - previous > 30) {
      previous = now;
      draw(now);
    }
    raf = requestAnimationFrame(loop);
  };
  const eye = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (entry.isIntersecting && !still) raf = requestAnimationFrame(loop);
  });
  const fit = () => {
    if (stopped) return;
    layout();
    draw(performance.now());
  };
  // CSS sizes the statue before its pixels arrive. Paint the first frame immediately.
  fit();
  canvas.dataset.ready = 'true';
  eye.observe(canvas);
  addEventListener('resize', fit);
  void document.fonts.ready.then(fit);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    eye.disconnect();
    removeEventListener('resize', fit);
  };
}

export default function ThinkHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pitchRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !imgRef.current || !pitchRef.current) return;
    return startThoughts(canvasRef.current, imgRef.current, pitchRef.current);
  }, []);

  return (
    <section className={styles.think}>
      <h1 className={styles.giant}>Think</h1>
      <canvas ref={canvasRef} className={styles.thought} aria-hidden="true" />
      <svg className={styles.stillCode} viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path id="thought-path" d="M-10 145 Q300 45 590 125 T970 100" />
        </defs>
        {Array.from({ length: LANES }, (_, i) => (
          <text key={i} dy={(i - 4) * 21}>
            <textPath href="#thought-path">{TEXT.slice(i * 41, i * 41 + 100)}</textPath>
          </text>
        ))}
      </svg>
      <Image
        ref={imgRef}
        className={styles.thinker}
        src="/images/thinker.webp"
        width={736}
        height={736}
        alt="Marble statue of a bearded thinker, finger to his lips, studying a laptop"
        priority
      />
      <div className={styles.pitch}>
        <p ref={pitchRef}>Daily coding challenges where AI sets the problem and you do the thinking.</p>
        <a className={styles.btn} href="#work">Fix your first bug</a>
      </div>
    </section>
  );
}
