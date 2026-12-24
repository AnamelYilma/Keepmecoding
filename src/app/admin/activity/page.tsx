import type { Metadata } from 'next';
import { adminRead, searchChoice, searchPage, type AdminActivityRow, type AdminPage, type RawSearch } from '@/lib/admin/data';
import ActivityTable from '@/components/admin/ActivityTable';
import { FilterLinks, PageTitle, Pager } from '@/components/admin/parts';

export const metadata: Metadata = { title: 'Activity | Admin' };

const PATH = '/admin/activity';
const RESULTS = [['', 'All results'], ['finished', 'Finished'], ['gave_up', 'Gave up'], ['left', 'Left'], ['in_progress', 'In progress']] as const;
const PERIODS = [['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All time']] as const;

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const search = await searchParams;
  const status = searchChoice(search, 'status', RESULTS.map(([value]) => value), '');
  const days = searchChoice(search, 'days', PERIODS.map(([value]) => value), '7');
  const page = searchPage(search);
  const params = { status, days };
  const data = await adminRead<AdminPage<AdminActivityRow>>('admin_list_activity', {
    p_status: status, p_days: days === 'all' ? null : Number(days), p_user_id: null, p_page: page,
  });

  return (
    <>
      <PageTitle title="Activity" note="One row for each person and challenge. Left means no result 24 hours after the last action." />
      <div className="mb-4 flex flex-wrap justify-between gap-x-8">
        <FilterLinks label="Result" path={PATH} params={params} name="status" value={status} options={RESULTS} />
        <FilterLinks label="Period" path={PATH} params={params} name="days" value={days} options={PERIODS} />
      </div>
      <ActivityTable rows={data.items} empty="No practice matches these filters." />
      <Pager path={PATH} params={params} page={page} total={data.total} />
    </>
  );
}
