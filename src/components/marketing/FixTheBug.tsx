'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { BROKEN_SLOGAN, judgeSlogan, splitWords, type SloganRun } from './sloganJudge';
import styles from './landing.module.css';

// A blob worker keeps an endless loop off the page and needs no eval.
function runSlogan(code: string, done: (result: SloganRun) => void) {
  const source = `postMessage({go:1});${code}
;try{postMessage({out:String(slogan(["Code","by","hand"])),other:String(slogan(["keep","it","in","your","head"]))})}catch(e){postMessage({err:e.message})}`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url);
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(url);
  };
  const finish = (result: SloganRun) => {
    stop();
    done(result);
  };
  worker.onmessage = (event: MessageEvent<SloganRun & { go?: number }>) => {
    if (!event.data.go) return finish(event.data);
    clearTimeout(timer);
    // The loop limit starts when the code does, so a slow computer is not blamed.
    timer = window.setTimeout(() => finish({ err: 'That loop never ends.' }), 1200);
  };
  worker.onerror = (event) => {
    event.preventDefault();
    finish({ err: (event.message || 'The code could not run').replace(/^Uncaught /, '') });
  };
  timer = window.setTimeout(() => finish({ err: 'The code runner did not start. Change a character to try again.' }), 8000);
  return stop;
}

const KEYWORDS = /\b(function|let|const|var|for|of|if|else|while|return)\b/;

export default function FixTheBug() {
  const [code, setCode] = useState(BROKEN_SLOGAN);
  const [headline, setHeadline] = useState(['Code', 'by']);
  const [verdict, setVerdict] = useState({ won: false, say: 'slogan() returned "Code by "' });
  const [gaveUp, setGaveUp] = useState(false);
  const codeRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (code === BROKEN_SLOGAN) return;
    let stop = () => {};
    const timer = window.setTimeout(() => {
      stop = runSlogan(code, (result) => {
        if (result.out !== undefined) setHeadline(splitWords(result.out.slice(0, 32)));
        setVerdict(judgeSlogan(result));
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [code]);

  function reset() {
    setCode(BROKEN_SLOGAN);
    setHeadline(['Code', 'by']);
    setVerdict(judgeSlogan({ out: 'Code by ' }));
    setGaveUp(false);
  }

  function handleButton() {
    if (verdict.won) {
      reset();
      codeRef.current?.focus({ preventScroll: true });
      return;
    }
    setCode(BROKEN_SLOGAN.replace('i < last', 'i <= last'));
    setGaveUp(true);
  }

  const { won } = verdict;
  return (
    <section id="work" className={`${styles.work} ${won ? styles.won : ''}`}>
      <div className={styles.bench}>
        <h2>
          {headline.map((word, i) => (
            <span key={`${word}-${i}`} className={word === 'hand' ? styles.hand : undefined}>{word}</span>
          ))}
          {!headline.includes('hand') && <i className={styles.caret} aria-hidden="true" />}
        </h2>
        <p className={styles.lead}>
          {!won
            ? 'This headline lost a word. The bug is in here.'
            : gaveUp
              ? 'The loop stopped one word early.'
              : 'Fixed. Those were your hands.'}
        </p>
        <div className={styles.editor}>
          <label className="sr-only" htmlFor="slogan-code">Edit the slogan function</label>
          <div className={styles.paper}>
            <pre aria-hidden="true">
              {code.split(KEYWORDS).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}
              {'\n'}
            </pre>
            <textarea
              id="slogan-code"
              ref={codeRef}
              wrap="off"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              value={code}
              onChange={(event) => {
                if (event.target.value === BROKEN_SLOGAN) return reset();
                setGaveUp(false);
                setCode(event.target.value);
              }}
            />
          </div>
        </div>
        <p className={styles.result} role="status">
          {won && gaveUp
            ? 'last is already the final position, so the loop has to include it: i <= last.'
            : verdict.say}
        </p>
        <button type="button" className={styles.textBtn} onClick={handleButton}>
          {!won ? 'I give up' : gaveUp ? 'Try it yourself' : 'Break it again'}
        </button>
      </div>
      <div className={styles.photo}>
        <Image
          src="/images/hand.webp"
          fill
          sizes="(max-width: 900px) 100vw, 42vw"
          alt="A mechanic's oil-covered hand holding a piston above a bench of tools"
        />
      </div>
    </section>
  );
}
