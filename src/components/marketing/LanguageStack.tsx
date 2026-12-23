import Link from 'next/link';
import { TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';
import LanguagePile from './LanguagePile';
import styles from './landing.module.css';

// Only languages with built-in challenges.
const LANGUAGES = ['TypeScript', 'Go', 'Python', 'PHP', 'Rust'];

// Tracks without built-in challenges would open an empty studio, so they render as plain text.
export default function LanguageStack({ drillCount, availableTracks }: { drillCount: number; availableTracks: number[] }) {
  const tracks = Object.entries(TRACK_DEFINITIONS);
  return (
    <section id="stack" className={styles.stack}>
      <div className={styles.wrap}>
        <h2>Every stack starts with the same thinking</h2>
        <p>{drillCount} challenges, {tracks.length} tracks, five languages. Pick one, or throw one.</p>
        <nav className={styles.languages} aria-label="Challenges by language">
          {LANGUAGES.map((language) => (
            <Link key={language} href={`/challenges?language=${language}`}>{language}</Link>
          ))}
        </nav>
        <ul className={styles.tracks} aria-label="Practice tracks">
          {tracks.map(([id, track]) => (
            <li key={id}>
              {availableTracks.includes(Number(id)) ? (
                <Link href={`/studio?track=${id}`}>{track.title}</Link>
              ) : (
                <span>{track.title}, no challenges yet</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <LanguagePile languages={LANGUAGES} />
    </section>
  );
}
