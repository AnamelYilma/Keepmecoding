import type { AdminOverview } from '@/lib/admin/data';
import styles from '@/app/admin/admin.module.css';

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const hour = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });

export default function VisitsChart({ series, hourly }: { series: AdminOverview['series']; hourly: boolean }) {
  const top = Math.max(1, ...series.map((slot) => slot.guests + slot.members));
  const label = (at: string) => (hourly ? hour : day).format(new Date(at));
  const height = (count: number) => ({ height: `${(count / top) * 100}%` });

  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-secondary">
        <span><span className={`${styles.swatch} ${styles.members}`} aria-hidden="true" />Signed in</span>
        <span><span className={`${styles.swatch} ${styles.guests}`} aria-hidden="true" />Guests</span>
        <span className="ml-auto tabular-nums">Highest: {top === 1 && series.every((s) => s.guests + s.members === 0) ? 0 : top}</span>
      </figcaption>
      <div className={styles.chart}>
        {series.map((slot) => (
          <div
            key={slot.at}
            className={styles.slot}
            tabIndex={0}
            role="img"
            aria-label={`${label(slot.at)}: ${slot.members} signed in, ${slot.guests} guests`}
          >
            {slot.guests > 0 && <div className={`${styles.bar} ${styles.guests}`} style={height(slot.guests)} />}
            {slot.members > 0 && <div className={`${styles.bar} ${styles.members}`} style={height(slot.members)} />}
            <div className={styles.tip} aria-hidden="true">
              {label(slot.at)}<br />Signed in: {slot.members}<br />Guests: {slot.guests}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-sm text-secondary" aria-hidden="true">
        <span>{label(series[0].at)}</span>
        <span>{label(series[series.length - 1].at)}</span>
      </div>
    </figure>
  );
}
