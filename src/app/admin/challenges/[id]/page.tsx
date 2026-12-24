import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adminRead, formatDay, requireAdminPage } from '@/lib/admin/data';
import ChallengeActions from '@/components/admin/ChallengeActions';
import ChallengeEditor from '@/components/admin/ChallengeEditor';
import { PageTitle, UserLink, languageName } from '@/components/admin/parts';
import { linkClass } from '@/components/admin/styles';
import { normalizeSources } from '@/lib/challenges/library';
import { uuidSchema } from '@/lib/challenges/schemas';
import { challengeToRawText } from '@/lib/challenges/updates';
import type { Challenge } from '@/lib/types/challenge';

export const metadata: Metadata = { title: 'Edit challenge | Admin' };

interface EditableChallenge {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  summary: string;
  topic: string;
  language: string;
  level: number;
  reason: string;
  learning_goal: string;
  hidden_at: string | null;
  created_at: string;
  updated_at: string;
  challenge: Omit<Challenge, 'reference'>;
  reference_solution: string;
  author_explanation: string;
  source_urls: unknown;
}

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminPage();
  if (!uuidSchema.safeParse(id).success) notFound();
  const item = await adminRead<EditableChallenge | null>('admin_get_challenge', { p_id: id });
  if (!item) notFound();

  return (
    <>
      <p className="mb-4"><Link href="/admin/challenges" className={linkClass}>All challenges</Link></p>
      <PageTitle title={item.title}>
        <ChallengeActions id={item.id} title={item.title} hidden={item.hidden_at !== null} afterDelete="/admin/challenges" />
      </PageTitle>
      <p className="mb-8 text-secondary">
        {item.hidden_at ? 'Hidden' : 'Public'}, {languageName(item.language)}, level {item.level}. Created by{' '}
        <UserLink id={item.owner_id} name={item.owner_name} /> on {formatDay(item.created_at)}.{' '}
        {!item.hidden_at && <Link href={`/challenges/${item.id}`} className={linkClass}>Open on the site</Link>}
      </p>
      <ChallengeEditor
        key={item.updated_at}
        id={item.id}
        initial={{
          title: item.title,
          topic: item.topic,
          summary: item.summary,
          reason: item.reason,
          learningGoal: item.learning_goal,
          explanation: item.author_explanation,
          sources: (normalizeSources(item.source_urls) ?? []).map((source) => `${source.label} | ${source.url}`).join('\n'),
          rawText: challengeToRawText(item.challenge, item.reference_solution),
        }}
      />
    </>
  );
}
