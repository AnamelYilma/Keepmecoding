'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import type { Body as MatterBody, Constraint as MatterConstraint } from 'matter-js';
import { LANGUAGE_LOGOS, LanguageLogo } from '@/components/ui/LanguageLogo';
import styles from './landing.module.css';

const COPIES = 3;

/** Drops the blocks in from above, then lets people drag, throw or tap them. */
async function startPile(pile: HTMLElement, isStopped: () => boolean) {
  const { Engine, Bodies, Body, Composite, Constraint } = await import('matter-js');
  if (isStopped()) return () => {};
  const engine = Engine.create();
  const blocks = Array.from(pile.children) as HTMLElement[];
  let bodies: MatterBody[] = [];
  let held: MatterConstraint | null = null;
  let raf = 0;
  let width = 0;

  const place = () =>
    bodies.forEach((body, i) => {
      const half = blocks[i].offsetWidth / 2;
      blocks[i].style.transform = `translate(${body.position.x - half}px, ${body.position.y - half}px) rotate(${body.angle}rad)`;
    });

  function build() {
    pile.classList.add(styles.live);
    width = pile.clientWidth;
    const height = pile.clientHeight;
    const size = blocks[0].offsetWidth;
    const perRow = Math.max(3, Math.floor(width / (size * 1.3)));
    bodies = blocks.map((_, i) =>
      Bodies.rectangle(
        ((i % perRow) + 0.5) * (width / perRow),
        -size - Math.floor(i / perRow) * size * 1.6 - (i % 3) * 40,
        size,
        size,
        { chamfer: { radius: size * 0.22 }, restitution: 0.35, friction: 0.4, angle: ((i * 37) % 10) / 10 - 0.5 }
      )
    );
    Composite.clear(engine.world, false);
    Composite.add(engine.world, [
      Bodies.rectangle(width / 2, height + 50, width * 3, 100, { isStatic: true }),
      Bodies.rectangle(-50, 0, 100, height * 8, { isStatic: true }),
      Bodies.rectangle(width + 50, 0, 100, height * 8, { isStatic: true }),
      ...bodies,
    ]);
    place();
  }

  // Fixed steps keep the fall equally fast on 60 Hz and 144 Hz screens.
  let last = 0;
  let owed = 0;
  const loop = (now: number) => {
    owed = Math.min(owed + now - (last || now), 100);
    last = now;
    for (; owed >= 1000 / 60; owed -= 1000 / 60) Engine.update(engine, 1000 / 60);
    place();
    raf = requestAnimationFrame(loop);
  };

  const spot = (event: PointerEvent) => {
    const box = pile.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const grab = (event: PointerEvent) => {
    const i = blocks.findIndex((block) => block.contains(event.target as Node));
    if (i < 0) return;
    // Touch keeps scrolling the page, so a tap kicks the block instead.
    if (event.pointerType !== 'mouse') {
      Body.setVelocity(bodies[i], { x: (i % 2 ? 1 : -1) * 6, y: -16 });
      Body.setAngularVelocity(bodies[i], 0.15);
      return;
    }
    event.preventDefault();
    held = Constraint.create({ pointA: spot(event), bodyB: bodies[i], pointB: { x: 0, y: 0 }, stiffness: 0.12, damping: 0.1, length: 0 });
    Composite.add(engine.world, held);
  };
  const move = (event: PointerEvent) => {
    if (held) held.pointA = spot(event);
  };
  const drop = () => {
    if (held) Composite.remove(engine.world, held);
    held = null;
  };
  // Phones fire resize when the address bar hides; only a new width needs a rebuild.
  const resize = () => {
    if (pile.clientWidth !== width) build();
  };

  build();
  const eye = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    last = 0;
    if (entry.isIntersecting) raf = requestAnimationFrame(loop);
  });
  eye.observe(pile);
  pile.addEventListener('pointerdown', grab);
  addEventListener('pointermove', move);
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  addEventListener('resize', resize);
  return () => {
    cancelAnimationFrame(raf);
    eye.disconnect();
    pile.removeEventListener('pointerdown', grab);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', drop);
    removeEventListener('pointercancel', drop);
    removeEventListener('resize', resize);
  };
}

export default function LanguagePile({ languages }: { languages: string[] }) {
  const pileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pile = pileRef.current;
    // With reduced motion the blocks stay in tidy rows.
    if (!pile || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stopped = false;
    let stop = () => {};
    pile.classList.add(styles.waiting);
    // The fall starts when a good part of the floor is on screen, so nobody misses it.
    const eye = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        eye.disconnect();
        startPile(pile, () => stopped)
          .then((cleanup) => {
            if (stopped) cleanup();
            else stop = cleanup;
          })
          .catch(() => {}) // Without the physics file the tidy rows are still fine.
          .finally(() => pile.classList.remove(styles.waiting));
      },
      { threshold: 0.35 }
    );
    eye.observe(pile);
    return () => {
      stopped = true;
      eye.disconnect();
      stop();
    };
  }, []);

  return (
    <div ref={pileRef} className={styles.pile} aria-hidden="true">
      {Array.from({ length: COPIES }, () => languages).flat().map((language, i) => (
        <div key={i} className={styles.block} style={{ '--c': LANGUAGE_LOGOS[language].color } as CSSProperties}>
          <LanguageLogo language={language} />
        </div>
      ))}
    </div>
  );
}
