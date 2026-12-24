import Link from 'next/link';
import { adminHref, adminRead, formatTime, searchChoice, type AdminOverview, type RawSearch } from '@/lib/admin/data';
import { ChallengeTitle, DataTable, FilterLinks, PageTitle, Stats, UserLink, languageName } from '@/components/admin/parts';
import { linkClass } from '@/components/admin/styles';
import VisitsChart from '@/components/admin/VisitsChart';

const PERIODS = [['1', 'Today'], ['7', '7 days'], ['30', '30 days']] as const;

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const days = searchChoice(await searchParams, 'days', ['1', '7', '30'], '7');
  const data = await adminRead<AdminOverview>('admin_overview', { p_days: Number(days) });
  const { users, visits, practice, challenges } = data;
  const mostUsed = Math.max(1, ...data.languages.map((row) => row.total));

  return (
    <div className="space-y-12">
      <div>
        <PageTitle title="Overview" note="Times are in UTC. Visits and practice leave out admin accounts.">
          <FilterLinks label="Period" path="/admin" params={{}} name="days" value={days} options={PERIODS} />
        </PageTitle>
        <Stats
          label="Main numbers"
          items={[
            { name: 'Visits', value: visits.total, note: `${visits.landing} opened the landing page` },
            { name: 'Signed-in visits', value: visits.members, note: `by ${visits.people} ${visits.people === 1 ? 'person' : 'people'}` },
            { name: 'New users', value: users.new, note: `${users.total} in total` },
            { name: 'New challenges', value: challenges.new, note: `${challenges.total} in total` },
            { name: 'People who tried', value: practice.tried },
            { name: 'People who finished', value: practice.finished },
            { name: 'People who gave up', value: practice.gave_up },
            { name: 'People who left', value: practice.left, note: 'no result after 24 hours' },
          ]}
        />
      </div>

      <section aria-labelledby="visits-title">
        <h2 id="visits-title" className="mb-2">Visits</h2>
        <VisitsChart series={data.series} hourly={days === '1'} />
      </section>

      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section aria-labelledby="languages-title">
          <h2 id="languages-title">Challenges by language</h2>
          <p className="mb-4 mt-2 text-sm text-secondary">
            All time: {challenges.public} public, {challenges.private} private, {challenges.hidden} hidden. Built-in challenges are not counted.
          </p>
          {data.languages.length === 0 && <p className="text-secondary">No challenges yet.</p>}
          <ul className="space-y-4">
            {data.languages.map((row) => (
              <li key={row.language}>
                <div className="flex justify-between gap-4">
                  <Link href={adminHref('/admin/challenges', { language: row.language })} className={linkClass}>{languageName(row.language)}</Link>
                  <span className="tabular-nums">{row.total}</span>
                </div>
                <div className="mt-1 h-1 bg-brand-primary" style={{ width: `${(row.total / mostUsed) * 100}%` }} aria-hidden="true" />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="newest-title">
          <h2 id="newest-title" className="mb-2">Newest challenges</h2>
          <DataTable
            caption="Newest challenges"
            rows={data.newest}
            rowKey={(row) => row.id}
            empty="No challenges yet."
            columns={[
              { label: 'Challenge', cell: (row) => <ChallengeTitle id={row.id} title={row.title} /> },
              { label: 'Creator', cell: (row) => <UserLink id={row.owner_id} name={row.owner_name} /> },
              { label: 'Language', cell: (row) => languageName(row.language) },
              { label: 'Created', cell: (row) => formatTime(row.created_at) },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
