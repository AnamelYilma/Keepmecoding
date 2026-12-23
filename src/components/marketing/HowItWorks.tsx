import Image from 'next/image';
import styles from './landing.module.css';

const STEPS = [
  { title: 'Pick a problem', text: 'Choose a language and a level, or let the mix surprise you. Each one is a small, real job: an expired ticket, a double charge, a broken form.' },
  { title: 'Write it yourself', text: 'Read the task, plan it, then type the code in the editor. There is no AI autocomplete, on purpose.' },
  { title: 'Test it, then defend it', text: 'Run the tests and submit. The judge shows where your solution breaks and asks a question, so you find the fix.' },
];

export default function HowItWorks() {
  return (
    <section id="how" className={styles.how}>
      <div className={styles.wrap}>
        <h2>A gym for people who code</h2>
        <p className={styles.howLead}>
          AI can write the code now. Keep Me Coding keeps you able to: short daily challenges that you solve by hand.
        </p>
        <ol className={styles.steps}>
          {STEPS.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <Image
          className={styles.shot}
          src="/images/editor.webp"
          width={2160}
          height={1200}
          sizes="(max-width: 1600px) 100vw, 1500px"
          alt="The Keep Me Coding editor: files and notes on the left, code in the middle, the task on the right"
        />
      </div>
    </section>
  );
}
