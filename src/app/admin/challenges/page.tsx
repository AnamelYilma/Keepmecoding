import type { Metadata } from 'next';
import {
  adminRead, formatDay, searchChoice, searchPage, searchText, type AdminChallengeRow, type AdminPage, type RawSearch,
} from '@/lib/admin/data';
import ChallengeActions from '@/components/admin/ChallengeActions';
import { ChallengeTitle, DataTable, FilterLinks, PageTitle, Pager, SearchForm, UserLink, languageName } from '@/components/admin/parts';

export const metadata: Metadata = { title: 'Challenges | Admin' };

const PATH = '/admin/challenges';
const STATUSES = [['', 'All'], ['public', 'Public'], ['hidden', 'Hidden'], ['private', 'Private']] as const;

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminChallengesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const search = await searchParams;
  const q = searchText(search, 'q');
  const language = searchText(search, 'language');
  const status = searchChoice(search, 'status', STATUSES.map(([value]) => value), '');
  const page = searchPage(search);
  const params = { q, language, status };
  const data = await adminRead<AdminPage<AdminChallengeRow> & { languages: string[] }>('admin_list_challenges', {
    p_query: q, p_language: language, p_status: status, p_page: page,
  });

  return (
    <>
      <PageTitle
        title="Challenges"
        note="Challenges saved in the database. Private ones are counted, but their title and content stay hidden from you."
      />
      <SearchForm path={PATH} params={params} value={q} label="Title or creator" />
      <div className="my-4 flex flex-wrap justify-between gap-x-8">
        <FilterLinks label="Status" path={PATH} params={params} name="status" value={status} options={STATUSES} />
        <FilterLinks
          label="Language" path={PATH} params={params} name="language" value={language}
          options={[['', 'All languages'], ...data.languages.map((name) => [name, languageName(name)] as const)]}
        />
      </div>
      <DataTable
        caption="Challenges"
        rows={data.items}
        rowKey={(row) => row.id}
        empty="No challenges match these filters."
        columns={[
          { label: 'Challenge', cell: (row) => <ChallengeTitle id={row.id} title={row.title} /> },
          { label: 'Creator', cell: (row) => <UserLink id={row.owner_id} name={row.owner_name} /> },
          { label: 'Language', cell: (row) => languageName(row.language) },
          { label: 'Status', cell: (row) => (row.is_private ? 'Private' : row.hidden_at ? 'Hidden' : 'Public') },
          { label: 'Created', cell: (row) => <span className="whitespace-nowrap">{formatDay(row.created_at)}</span> },
          { label: 'Tried', number: true, cell: (row) => row.tried },
          { label: 'Finished', number: true, cell: (row) => row.finished },
          { label: 'Gave up', number: true, cell: (row) => row.gave_up },
          {
            label: 'Actions',
            cell: (row) => row.title === null
              ? <span className="text-secondary">None</span>
              : <ChallengeActions id={row.id} title={row.title} hidden={row.hidden_at !== null} />,
          },
        ]}
      />
      <Pager path={PATH} params={params} page={page} total={data.total} />
    </>
  );
}
