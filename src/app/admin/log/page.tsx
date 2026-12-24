import type { Metadata } from 'next';
import { adminRead, formatTime, searchPage, type AdminPage, type RawSearch } from '@/lib/admin/data';
import { DataTable, PageTitle, Pager } from '@/components/admin/parts';

export const metadata: Metadata = { title: 'Admin log | Admin' };

const ACTIONS: Record<string, string> = {
  edit_challenge: 'Edited challenge',
  hide_challenge: 'Hid challenge',
  unhide_challenge: 'Unhid challenge',
  delete_challenge: 'Deleted challenge',
  dismiss_reports: 'Dismissed reports',
  ban_user: 'Banned user',
  unban_user: 'Unbanned user',
  delete_user: 'Deleted user',
};

interface ActionRow {
  id: number;
  admin_email: string;
  action: string;
  target_label: string;
  created_at: string;
}

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminLogPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const page = searchPage(await searchParams);
  const data = await adminRead<AdminPage<ActionRow>>('admin_list_actions', { p_page: page });
  return (
    <>
      <PageTitle title="Admin log" note="Every change an admin made to a challenge or a user." />
      <DataTable
        caption="Admin actions"
        rows={data.items}
        rowKey={(row) => String(row.id)}
        empty="No admin actions yet."
        columns={[
          { label: 'Action', cell: (row) => ACTIONS[row.action] ?? row.action },
          { label: 'Target', cell: (row) => row.target_label },
          { label: 'Admin', cell: (row) => row.admin_email },
          { label: 'When', cell: (row) => formatTime(row.created_at) },
        ]}
      />
      <Pager path="/admin/log" params={{}} page={page} total={data.total} />
    </>
  );
}
