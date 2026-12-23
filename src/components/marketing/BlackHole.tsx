'use client';

import { useEffect, useRef, useState } from 'react';
import { CODE_LINES } from './codeLines';
import { HOLE_SHADER } from './holeShader';
import styles from './landing.module.css';

const SHEET = 2048;
const ROWS = 64;

type Hole = { type: (text: string) => void; stop: () => void };

function startHole(canvas: HTMLCanvasElement): Hole | null {
  const gl = canvas.getContext('webgl', { antialias: false });
  const sheet = document.createElement('canvas');
  const ctx = sheet.getContext('2d');
  if (!gl || !ctx) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const font = getComputedStyle(canvas).getPropertyValue('--font-geist-mono') || 'monospace';

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'],
    [gl.FRAGMENT_SHADER, HOLE_SHADER],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = { res: uniform('res'), center: uniform('center'), t: uniform('t'), flow: uniform('flow'), pull: uniform('pull'), open: uniform('open') };

  // Text sheet: the red channel is the platform's code, green is what the visitor typed.
  sheet.width = sheet.height = SHEET;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  let words = '';
  function write() {
    if (!gl || !ctx) return;
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, SHEET, SHEET);
    ctx.font = `500 25px ${font}`;
    ctx.textBaseline = 'middle';
    const cell = ctx.measureText('m').width;
    const cols = Math.floor(SHEET / cell);
    ctx.save();
    ctx.scale(SHEET / (cols * cell), 1);
    for (let r = 0; r < ROWS; r++) {
      let line = '';
      let k = r * 7;
      while (line.length < cols) line += CODE_LINES[k++ % CODE_LINES.length] + '  ';
      line = line.slice(0, cols);
      const y = (r + 0.5) * (SHEET / ROWS);
      if (words && r % 3 === 1) {
        const step = Math.max(words.length + 14, 30);
        for (let at = (r * 11) % step; at + words.length < cols; at += step) {
          const from = Math.max(0, at - 2);
          const to = at + words.length + 2;
          line = (line.slice(0, from) + ' '.repeat(to - from) + line.slice(to)).slice(0, cols);
          ctx.fillStyle = 'lime';
          ctx.fillText(words, at * cell, y);
        }
      }
      ctx.fillStyle = 'red';
      ctx.fillText(line, 0, y);
    }
    ctx.restore();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  let scale = 1;
  let slow = 0;
  let pull = 0;
  let target = 0;
  let flow = 0;
  let last = 0;
  let time = 0;
  let raf = 0;
  function draw() {
    if (!gl) return;
    const d = Math.min(devicePixelRatio || 1, 1.5) * scale;
    const w = Math.round(canvas.clientWidth * d);
    const h = Math.round(canvas.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const narrow = canvas.clientWidth <= 900;
    gl.uniform2f(u.res, w, h);
    gl.uniform2f(u.center, narrow ? 0.3 : 0.36, narrow ? 0.46 : 0.45);
    gl.uniform1f(u.open, narrow ? 1.05 : 1.5);
    gl.uniform1f(u.t, time);
    gl.uniform1f(u.flow, flow % 1);
    gl.uniform1f(u.pull, pull);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    // Weak graphics chips get fewer pixels instead of a stutter.
    slow = now - last > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 12 && scale > 0.75) {
      scale -= 0.15;
      slow = 0;
    }
    last = now;
    time += dt;
    target = Math.max(0, target - dt * 0.28);
    pull += (Math.min(target, 1) - pull) * Math.min(1, dt * 5);
    flow += dt * (0.022 - 0.1 * pull);
    draw();
    raf = requestAnimationFrame(tick);
  }

  write();
  const eye = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (!entry.isIntersecting) return;
    if (still) return draw();
    last = performance.now();
    raf = requestAnimationFrame(tick);
  });
  eye.observe(canvas);
  if (still) addEventListener('resize', draw);
  return {
    type(text) {
      words = text;
      target = Math.min(1.25, target + 0.4);
      if (still) pull = text ? 0.8 : 0;
      write();
      if (still) draw();
    },
    stop() {
      cancelAnimationFrame(raf);
      eye.disconnect();
      removeEventListener('resize', draw);
    },
  };
}

export default function BlackHole() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const holeRef = useRef<Hole | null>(null);
  const [typed, setTyped] = useState('');

  // The drawing is heavy, so nothing is set up until the section is close to the screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        holeRef.current = startHole(canvas);
      },
      { rootMargin: '400px' }
    );
    near.observe(canvas);
    return () => {
      near.disconnect();
      holeRef.current?.stop();
      holeRef.current = null;
    };
  }, []);

  return (
    <section className={styles.hole}>
      <canvas ref={canvasRef} className={styles.space} aria-hidden="true" />
      <div className={`${styles.wrap} ${styles.holeText}`}>
        <h2>Skills you stop using disappear</h2>
        <div className={styles.pull}>
          <label htmlFor="typed">Type anything to pull them back</label>
          <input
            id="typed"
            type="text"
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              holeRef.current?.type(event.target.value);
            }}
          />
          <p role="status">{typed ? 'Stop, and it starts falling again.' : ''}</p>
        </div>
      </div>
    </section>
  );
}
