import type { Metadata } from 'next';
import { adminRead, formatDay, formatTime, searchChoice, searchPage, searchText, type AdminPage, type AdminUserRow, type RawSearch } from '@/lib/admin/data';
import { DataTable, FilterLinks, PageTitle, Pager, SearchForm, UserLink } from '@/components/admin/parts';

export const metadata: Metadata = { title: 'Users | Admin' };

const PATH = '/admin/users';
const STATUSES = [['', 'All'], ['banned', 'Banned'], ['admin', 'Admins']] as const;

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const search = await searchParams;
  const q = searchText(search, 'q');
  const status = searchChoice(search, 'status', STATUSES.map(([value]) => value), '');
  const page = searchPage(search);
  const params = { q, status };
  const data = await adminRead<AdminPage<AdminUserRow>>('admin_list_users', {
    p_query: q, p_status: status, p_user_id: null, p_page: page,
  });

  return (
    <>
      <PageTitle title="Users" note={`${data.total.toLocaleString('en-US')} found. Open a person to see their visits and practice, or to ban or delete them.`} />
      <SearchForm path={PATH} params={params} value={q} label="Name or email" />
      <div className="my-4">
        <FilterLinks label="Status" path={PATH} params={params} name="status" value={status} options={STATUSES} />
      </div>
      <DataTable
        caption="Users"
        rows={data.items}
        rowKey={(row) => row.id}
        empty="No users match these filters."
        columns={[
          {
            label: 'Person',
            cell: (row) => (
              <>
                <UserLink id={row.id} name={row.name} />
                <div className="text-sm text-secondary">{row.email}</div>
              </>
            ),
          },
          { label: 'Status', cell: (row) => (row.is_banned ? 'Banned' : row.is_admin ? 'Admin' : 'Active') },
          { label: 'Joined', cell: (row) => formatDay(row.created_at) },
          { label: 'Last visit', cell: (row) => (row.last_visit_at ? formatTime(row.last_visit_at) : 'None yet') },
          { label: 'Visits', number: true, cell: (row) => row.visits },
          { label: 'Tried', number: true, cell: (row) => row.tried },
          { label: 'Finished', number: true, cell: (row) => row.finished },
          { label: 'Gave up', number: true, cell: (row) => row.gave_up },
          { label: 'Created', number: true, cell: (row) => row.public_challenges + row.private_challenges },
        ]}
      />
      <Pager path={PATH} params={params} page={page} total={data.total} />
    </>
  );
}
