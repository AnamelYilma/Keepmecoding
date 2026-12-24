import { formatTime, type AdminActivityRow } from '@/lib/admin/data';
import { getBuiltInCatalogItems } from '@/lib/challenges/libraryQuery';
import { ChallengeTitle, DataTable, UserLink, languageName, runStatusLabel, type Column } from './parts';

function challengeName(row: AdminActivityRow) {
  if (row.source === 'pasted') return 'Pasted challenge';
  if (row.source === 'builtin') {
    return getBuiltInCatalogItems().find((item) => item.id === `builtin:${row.builtin_id}`)?.title ?? 'Built-in challenge';
  }
  if (row.is_private) return <span className="text-secondary">Private challenge</span>;
  if (!row.challenge_id) return <span className="text-secondary">Deleted challenge</span>;
  return <ChallengeTitle id={row.challenge_id} title={row.title} />;
}

export default function ActivityTable({ rows, empty, showUser = true }: { rows: AdminActivityRow[]; empty: string; showUser?: boolean }) {
  const columns: Column<AdminActivityRow>[] = [
    { label: 'Challenge', cell: challengeName },
    { label: 'Language', cell: (row) => languageName(row.language) },
    { label: 'Result', cell: (row) => runStatusLabel(row.status) },
    { label: 'Checks', number: true, cell: (row) => row.checks },
    { label: 'Opened', cell: (row) => formatTime(row.first_at) },
    { label: 'Last active', cell: (row) => formatTime(row.last_at) },
  ];
  if (showUser) columns.unshift({ label: 'Person', cell: (row) => <UserLink id={row.user_id} name={row.user_name} /> });
  return (
    <DataTable
      caption="Practice activity"
      rows={rows}
      rowKey={(row, index) => `${row.user_id}:${row.first_at}:${index}`}
      empty={empty}
      columns={columns}
    />
  );
}
