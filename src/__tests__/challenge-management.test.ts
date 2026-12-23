import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  patchChallengeSchema,
  removeMemberSchema,
  revokeInviteSchema,
  uuidSchema,
} from '../lib/challenges/schemas';
import {
  computeCombinedPagination,
  filterBuiltInItems,
  getBuiltInCatalogItems,
  parseLibraryQueryParams,
  sanitizePostgrestSearch,
  sortBuiltInItems,
  sortLibraryIndex,
} from '../lib/challenges/libraryQuery';
import { formatChallengeDate } from '../lib/challenges/library';
import { historyQuerySchema, postHistoryBodySchema } from '../lib/history/schemas';
import {
  changePasswordSchema,
  deleteAccountSchema,
  patchAccountSchema,
  updateProfileSchema,
} from '../lib/account/schemas';

const projectRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

function run() {
  console.log('--- Starting Challenge Management Tests (M4) ---');

  // 1. UUID validation
  assert.equal(uuidSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success, true);
  assert.equal(uuidSchema.safeParse('not-a-uuid').success, false);

  // 2. PATCH allowlist validation
  const validPatch = patchChallengeSchema.safeParse({
    title: 'Updated Challenge Title',
    visibility: 'private',
  });
  assert.equal(validPatch.success, true, 'Allows valid title and visibility update');

  // Rejects mass assignment fields
  const massAssignment = patchChallengeSchema.safeParse({
    title: 'Valid Title',
    owner_id: '00000000-0000-0000-0000-000000000001',
  });
  assert.equal(massAssignment.success, false, 'Rejects owner_id mass assignment');

  const idAssignment = patchChallengeSchema.safeParse({
    id: '00000000-0000-0000-0000-000000000001',
  });
  assert.equal(idAssignment.success, false, 'Rejects id mass assignment');

  // Rejects temporary visibility via PATCH
  const tempVis = patchChallengeSchema.safeParse({ visibility: 'temporary' });
  assert.equal(tempVis.success, false, 'Rejects temporary visibility in PATCH');

  // Rejects empty PATCH payload
  const emptyPatch = patchChallengeSchema.safeParse({});
  assert.equal(emptyPatch.success, false, 'Rejects empty PATCH payload');

  // Rejects short title or summary
  assert.equal(patchChallengeSchema.safeParse({ title: 'ab' }).success, false, 'Rejects title < 3 chars');
  assert.equal(patchChallengeSchema.safeParse({ summary: 'too short' }).success, false, 'Rejects summary < 10 chars');

  // Rejects invalid source URL protocol
  assert.equal(
    patchChallengeSchema.safeParse({
      sources: [{ label: 'Bad', url: 'not-a-url' }],
    }).success,
    false
  );

  // 3. Route security & revalidation checks
  const routeSrc = read('src/app/api/challenges/[id]/route.ts');
  assert.ok(routeSrc.includes('export async function PATCH'), 'PATCH handler exists');
  assert.ok(routeSrc.includes('export async function DELETE'), 'DELETE handler exists');
  assert.ok(routeSrc.includes("existing.owner_id !== user.id"), 'Ownership check enforced in PATCH/DELETE');
  assert.ok(routeSrc.includes("revalidatePath('/challenges')"), 'Revalidates /challenges cache');
  assert.ok(routeSrc.includes('patchChallengeSchema.safeParse'), 'Validates PATCH body with strict schema');

  // 4. UI anti-AI-slop & confirmation check
  for (const file of [
    'src/components/ui/ConfirmDialog.tsx',
    'src/components/challenges/ChallengeEditModal.tsx',
    'src/app/challenges/[id]/ChallengeDetailsPage.tsx',
    'src/app/challenges/ChallengeLibraryPage.tsx',
  ]) {
    const src = read(file);
    assert.ok(!src.includes('\u2014'), `No em dashes in ${file}`);
    assert.ok(!src.includes('Sparkles') && !src.includes('Wand2') && !src.includes('Zap'), `No banned icons in ${file}`);
  }

  console.log('--- Challenge Management Tests (M4): All checks passed! ---');

  console.log('--- Starting Invite Revoke & Member Removal Tests (M5) ---');

  assert.equal(
    revokeInviteSchema.safeParse({ inviteId: '550e8400-e29b-41d4-a716-446655440000' }).success,
    true
  );
  assert.equal(revokeInviteSchema.safeParse({ inviteId: 'bad-id' }).success, false);
  assert.equal(
    revokeInviteSchema.safeParse({ inviteId: '550e8400-e29b-41d4-a716-446655440000', extra: 1 }).success,
    false
  );

  assert.equal(
    removeMemberSchema.safeParse({ userId: '550e8400-e29b-41d4-a716-446655440000' }).success,
    true
  );
  assert.equal(removeMemberSchema.safeParse({ userId: 'bad-id' }).success, false);

  const invitesRoute = read('src/app/api/challenges/[id]/invites/route.ts');
  assert.ok(invitesRoute.includes('export async function DELETE'), 'Invites DELETE handler exists');
  assert.ok(invitesRoute.includes('is_revoked: true'), 'Invites DELETE marks invite revoked');
  assert.ok(invitesRoute.includes('challenge.owner_id !== user.id'), 'Invites DELETE checks ownership');

  const membersRoute = read('src/app/api/challenges/[id]/members/route.ts');
  assert.ok(membersRoute.includes('export async function GET'), 'Members GET handler exists');
  assert.ok(membersRoute.includes('export async function DELETE'), 'Members DELETE handler exists');
  assert.ok(membersRoute.includes('challenge.owner_id !== user.id'), 'Members routes check ownership');
  assert.ok(membersRoute.includes('get_challenge_members'), 'Members GET uses get_challenge_members RPC');

  const migrationSql = read('supabase/migrations/202612120002_invite_revoke_and_member_removal.sql');
  assert.ok(migrationSql.includes('for delete to authenticated'), 'Migration adds delete RLS policy on challenge_access');
  assert.ok(migrationSql.includes('is_challenge_owner'), 'Migration scopes delete/list to challenge owner');
  assert.ok(!migrationSql.includes('u.email'), 'get_challenge_members never exposes user emails');

  const inviteModalSrc = read('src/components/challenges/InviteModal.tsx');
  assert.ok(!inviteModalSrc.includes('\u2014'), 'No em dashes in InviteModal');
  assert.ok(inviteModalSrc.includes('handleRevokeInvite') && inviteModalSrc.includes('handleRemoveMember'), 'InviteModal exposes revoke and remove handlers');

  console.log('--- Invite Revoke & Member Removal Tests (M5): All checks passed! ---');

  console.log('--- Starting Library Pagination & Search Tests (M8) ---');

  const parsedParams = parseLibraryQueryParams(
    new URLSearchParams('tab=mine&q=rate+limit&language=Go&level=4&sort=level_desc&page=2&limit=15')
  );
  assert.equal(parsedParams.tab, 'mine');
  assert.equal(parsedParams.q, 'rate limit');
  assert.equal(parsedParams.language, 'Go');
  assert.equal(parsedParams.level, 4);
  assert.equal(parsedParams.sort, 'level_desc');
  assert.equal(parsedParams.page, 2);
  assert.equal(parsedParams.limit, 15);

  const clampedParams = parseLibraryQueryParams(new URLSearchParams('page=-3&limit=999&level=99&sort=invalid'));
  assert.equal(clampedParams.page, 1, 'Clamps invalid page to 1');
  assert.equal(clampedParams.limit, 20, 'Falls back invalid limit > 50 to 20');
  assert.equal(clampedParams.level, undefined, 'Ignores out-of-range level');
  assert.equal(clampedParams.sort, 'newest', 'Falls back invalid sort to newest');

  const sanitized = sanitizePostgrestSearch('auth,visibility.eq.private,(id)%_*');
  assert.ok(!sanitized.includes(',') && !sanitized.includes('(') && !sanitized.includes('%'), 'Sanitizes PostgREST operators');

  const builtIns = getBuiltInCatalogItems();
  assert.equal(builtIns.length, 60, 'Loads all 60 built-in catalog items');
  const rustBuiltIns = filterBuiltInItems(builtIns, {
    q: '',
    topic: '',
    language: 'Rust',
    type: '',
    visibility: 'all',
  });
  assert.equal(rustBuiltIns.length, 12, 'Filters 12 built-in Rust challenges');

  const pubOnlyBuiltIns = filterBuiltInItems(builtIns, {
    q: '',
    topic: '',
    language: '',
    type: '',
    visibility: 'public',
  });
  assert.equal(pubOnlyBuiltIns.length, 0, 'Excludes built-ins when visibility=public');

  const page1 = computeCombinedPagination(60, 15, 1, 20);
  assert.equal(page1.totalCount, 75);
  assert.equal(page1.totalPages, 4);
  assert.equal(page1.builtInStart, 0);
  assert.equal(page1.builtInEnd, 20);
  assert.equal(page1.dbNeeded, 0);

  const page4 = computeCombinedPagination(60, 15, 4, 20);
  assert.equal(page4.builtInStart, 60);
  assert.equal(page4.builtInEnd, 60);
  assert.equal(page4.dbOffset, 0);
  assert.equal(page4.dbNeeded, 20);

  const dbFirstPage1 = computeCombinedPagination(60, 5, 1, 20, true);
  assert.equal(dbFirstPage1.dbOffset, 0);
  assert.equal(dbFirstPage1.dbNeeded, 5);
  assert.equal(dbFirstPage1.builtInStart, 0);
  assert.equal(dbFirstPage1.builtInEnd, 15);

  const dbFirstPage2 = computeCombinedPagination(60, 5, 2, 20, true);
  assert.equal(dbFirstPage2.dbNeeded, 0);
  assert.equal(dbFirstPage2.builtInStart, 15);
  assert.equal(dbFirstPage2.builtInEnd, 35);

  const sortedByTitle = sortBuiltInItems(builtIns, 'title_asc');
  assert.ok(sortedByTitle[0].title.localeCompare(sortedByTitle[1].title) <= 0, 'Sorts built-ins by title ascending');
  const sortedByLevelDesc = sortBuiltInItems(builtIns, 'level_desc');
  assert.ok(sortedByLevelDesc[0].level >= sortedByLevelDesc[sortedByLevelDesc.length - 1].level, 'Sorts built-ins by level descending');
  const sortedByLevelAsc = sortBuiltInItems(builtIns, 'level_asc');
  assert.ok(sortedByLevelAsc[0].level <= sortedByLevelAsc[sortedByLevelAsc.length - 1].level, 'Sorts built-ins by level ascending');

  const search = (q: string) => filterBuiltInItems(builtIns, parseLibraryQueryParams(new URLSearchParams({ q })));
  assert.ok(search('go').length > 0 && search('go').every((item) => item.language === 'Go'), 'A language name finds only that language');
  assert.deepEqual(search('go token').map((i) => i.id).sort(), search('token  GO').map((i) => i.id).sort(), 'Word order and case do not matter');
  assert.ok(search('go token').length > 0 && search('go token').length < search('go').length, 'Every word narrows the search');
  assert.ok(search('distributed').length > 0, 'Search finds the topic names people see');
  assert.equal(search('zzzz').length, 0);

  const mixed = sortLibraryIndex(builtIns, 'mixed', 'day-1');
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id);
  assert.deepEqual(ids(sortLibraryIndex([...builtIns].reverse(), 'mixed', 'day-1')), ids(mixed), 'Mixed order is the same on every page load');
  assert.deepEqual([...ids(mixed)].sort(), ids(builtIns).sort(), 'Mixed order keeps every challenge once');
  assert.notDeepEqual(ids(sortLibraryIndex(builtIns, 'mixed', 'day-2')), ids(mixed), 'A new seed gives a new order');
  assert.ok(new Set(mixed.slice(0, 10).map((row) => row.level)).size >= 4, 'The first rows show several levels');
  const merged = sortLibraryIndex([...builtIns, { id: 'db-1', title: 'AAA first', level: 1 }], 'title_asc', '');
  assert.equal(merged[0].id, 'db-1', 'Community challenges sort together with built-ins');

  assert.equal(formatChallengeDate(''), '');
  assert.equal(formatChallengeDate('not-a-date'), '');
  assert.ok(formatChallengeDate('2026-12-20T10:00:00Z').includes('2026'), 'Formats valid ISO date');

  const libraryRoute = read('src/app/api/challenges/route.ts');
  assert.ok(!libraryRoute.includes('.limit(200)'), 'Removed hardcoded limit(200) in /api/challenges');
  assert.ok(libraryRoute.includes('.range('), 'Uses server-side .range() pagination');
  assert.ok(libraryRoute.includes('applyDbSort('), 'Applies server-side sort in /api/challenges');
  assert.ok(libraryRoute.includes('createdAt: typeof row.created_at'), 'Exposes createdAt in /api/challenges items');
  assert.ok(libraryRoute.includes('export async function POST(request: NextRequest)'), 'POST handler exists in /api/challenges');
  assert.ok(libraryRoute.includes('prepareChallenge(payload)'), 'POST /api/challenges validates input with prepareChallenge');
  assert.ok(libraryRoute.includes("revalidatePath('/challenges')"), 'POST /api/challenges revalidates /challenges');
  assert.ok(libraryRoute.includes('const { reference, explanation, sources, solverChallenge, ...fields } = prepared.challenge'), 'POST /api/challenges strips reference solution from solver challenge');
  assert.ok(libraryRoute.includes(".eq('owner_id', user.id)"), 'POST /api/challenges scopes cleanup delete to owner');

  const libraryPage = read('src/app/challenges/ChallengeLibraryPage.tsx');
  assert.ok(libraryPage.includes('window.history.replaceState') && !libraryPage.includes('router.replace('), 'Filters avoid a server page navigation');
  for (const source of [libraryPage, read('src/components/challenges/SpacedRepetitionPanel.tsx')]) {
    assert.ok(!source.includes('sample-challenges') && source.includes('/studio?builtin='), 'Studio loads the selected built-in');
  }
  assert.ok(libraryPage.includes('updateSearchParams'), 'ChallengeLibraryPage syncs filters/pagination to URL');
  assert.ok(libraryPage.includes('Sort challenges') && libraryPage.includes('Newest first'), 'ChallengeLibraryPage renders sort control');
  assert.ok(libraryPage.includes('formatChallengeDate'), 'ChallengeLibraryPage renders challenge date');
  assert.ok(!libraryPage.includes('\u2014'), 'No em dashes in ChallengeLibraryPage');

  console.log('--- Library Pagination & Search Tests (M8): All checks passed! ---');

  console.log('--- Starting Account History Tests (M7) ---');

  assert.equal(
    postHistoryBodySchema.safeParse({
      track: 1,
      level: 3,
      type: 'Fix Bug',
      taskTitle: 'Token expiry check',
      verdict: 'PASS',
      language: 'TypeScript',
      clientRecordId: 'hist_123',
    }).success,
    true
  );

  assert.equal(
    postHistoryBodySchema.safeParse({
      records: [
        {
          track: 2,
          level: 4,
          type: 'Build',
          taskTitle: 'Rate limiter',
          verdict: 'PARTIAL',
          language: 'Go',
        },
      ],
    }).success,
    true
  );

  assert.equal(
    postHistoryBodySchema.safeParse({
      track: 15,
      level: 1,
      type: 'Fix',
      taskTitle: 'Bad track',
      verdict: 'PASS',
      language: 'Go',
    }).success,
    false,
    'Rejects out-of-range track'
  );

  assert.equal(
    postHistoryBodySchema.safeParse({
      track: 1,
      level: 1,
      type: 'Fix',
      taskTitle: 'Bad verdict',
      verdict: 'SKIP',
      language: 'Go',
    }).success,
    false,
    'Rejects invalid verdict'
  );

  assert.equal(historyQuerySchema.safeParse({ page: '2', limit: '25', verdict: 'PASS' }).success, true);

  const historyMigration = read('supabase/migrations/202612120003_practice_history.sql');
  assert.ok(historyMigration.includes('enable row level security'), 'practice_history enables RLS');
  assert.ok(historyMigration.includes('user_id = (select auth.uid())'), 'practice_history scopes RLS to auth.uid()');
  assert.ok(historyMigration.includes('revoke all on public.practice_history from anon'), 'Revokes anon access');

  const historyRoute = read('src/app/api/history/route.ts');
  assert.ok(historyRoute.includes("onConflict: 'user_id,client_record_id'"), 'History POST deduplicates migrated records');
  assert.ok(historyRoute.includes(".eq('user_id', user.id)"), 'History DELETE/GET scopes to user.id');

  const historyPage = read('src/app/history/HistoryPage.tsx');
  assert.ok(!historyPage.includes('\u2014'), 'No em dashes in HistoryPage');

  console.log('--- Account History Tests (M7): All checks passed! ---');

  console.log('--- Starting Account Settings Tests (M6) ---');

  assert.equal(updateProfileSchema.safeParse({ action: 'update_profile', fullName: 'Ada Lovelace' }).success, true);
  assert.equal(updateProfileSchema.safeParse({ action: 'update_profile', fullName: 'A' }).success, false);
  assert.equal(
    patchAccountSchema.safeParse({
      action: 'change_password',
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'newPassword1',
    }).success,
    true
  );
  assert.equal(
    changePasswordSchema.safeParse({
      action: 'change_password',
      currentPassword: 'oldPassword1',
      newPassword: 'newPassword1',
      confirmPassword: 'differentPassword',
    }).success,
    false,
    'Rejects mismatched password confirmation'
  );
  assert.equal(
    changePasswordSchema.safeParse({
      action: 'change_password',
      currentPassword: 'samePassword1',
      newPassword: 'samePassword1',
      confirmPassword: 'samePassword1',
    }).success,
    false,
    'Rejects reusing current password'
  );
  assert.equal(deleteAccountSchema.safeParse({ confirmation: 'DELETE' }).success, true);
  assert.equal(deleteAccountSchema.safeParse({ confirmation: 'delete' }).success, false);

  const accountRoute = read('src/app/api/account/route.ts');
  assert.ok(accountRoute.includes('signInWithPassword'), 'Verifies current password before changing password');
  assert.ok(accountRoute.includes('admin.auth.admin.deleteUser'), 'Uses admin deleteUser on server');
  assert.ok(accountRoute.includes('auth.signOut'), 'Signs out after account deletion');

  const accountPage = read('src/app/settings/account/AccountSettingsPage.tsx');
  assert.ok(accountPage.includes('confirmKeyword="DELETE"'), 'Requires typing DELETE to confirm account deletion');
  assert.ok(!accountPage.includes('\u2014'), 'No em dashes in AccountSettingsPage');

  console.log('--- Account Settings Tests (M6): All checks passed! ---');
}

run();
