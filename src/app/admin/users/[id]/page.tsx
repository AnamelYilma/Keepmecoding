import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adminRead, formatDay, formatTime, requireAdminPage, searchPage, type AdminActivityRow, type AdminPage, type AdminUserRow, type RawSearch } from '@/lib/admin/data';
import ActivityTable from '@/components/admin/ActivityTable';
import { DataTable, PageTitle, Pager, Stats } from '@/components/admin/parts';
import { linkClass } from '@/components/admin/styles';
import UserActions from '@/components/admin/UserActions';
import { uuidSchema } from '@/lib/challenges/schemas';

export const metadata: Metadata = { title: 'User | Admin' };

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminUserPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearch>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  await requireAdminPage();
  if (!uuidSchema.safeParse(id).success) notFound();
  const page = searchPage(search);
  const [users, visits, activity] = await Promise.all([
    adminRead<AdminPage<AdminUserRow>>('admin_list_users', { p_query: '', p_status: '', p_user_id: id, p_page: 1 }),
    adminRead<{ started_at: string; last_seen_at: string }[]>('admin_list_visits', { p_user_id: id }),
    adminRead<AdminPage<AdminActivityRow>>('admin_list_activity', { p_status: '', p_days: null, p_user_id: id, p_page: page }),
  ]);
  const user = users.items[0];
  if (!user) notFound();

  return (
    <div className="space-y-12">
      <div>
        <p className="mb-4"><Link href="/admin/users" className={linkClass}>All users</Link></p>
        <PageTitle title={user.name}>
          {!user.is_admin && (
            <UserActions id={user.id} name={user.name} banned={user.is_banned} publicChallenges={user.public_challenges} privateChallenges={user.private_challenges} />
          )}
        </PageTitle>
        <p className="mb-8 break-words text-secondary">
          {user.is_banned ? 'Banned' : user.is_admin ? 'Admin' : 'Active'}. {user.email}. Joined {formatDay(user.created_at)}.
        </p>
        {user.is_admin
          ? <p className="text-secondary">Admin accounts are left out of the practice numbers and cannot be banned or deleted here.</p>
          : (
            <Stats
              label="Totals"
              items={[
                { name: 'Visits', value: user.visits },
                { name: 'Challenges tried', value: user.tried },
                { name: 'Finished', value: user.finished },
                { name: 'Gave up', value: user.gave_up },
                { name: 'Public challenges', value: user.public_challenges },
                { name: 'Private challenges', value: user.private_challenges },
              ]}
            />
          )}
      </div>

      {!user.is_admin && (
        <section aria-labelledby="practice-title">
          <h2 id="practice-title" className="mb-2">Practice</h2>
          <ActivityTable rows={activity.items} empty="No practice yet." showUser={false} />
          <Pager path={`/admin/users/${id}`} params={{}} page={page} total={activity.total} />
        </section>
      )}

      <section aria-labelledby="visits-title">
        <h2 id="visits-title" className="mb-2">Last 20 visits</h2>
        <DataTable
          caption="Last 20 visits"
          rows={visits}
          rowKey={(row, index) => `${row.started_at}:${index}`}
          empty="No visits counted yet."
          columns={[
            { label: 'Started', cell: (row) => formatTime(row.started_at) },
            { label: 'Last seen', cell: (row) => formatTime(row.last_seen_at) },
          ]}
        />
      </section>
    </div>
  );
}
