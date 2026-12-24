import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/admin/data';
import { PageTitle } from '@/components/admin/parts';
import AdminReportsPage from './AdminReportsPage';

export const metadata: Metadata = { title: 'Reports | Admin' };

// Live data behind a role check: nothing here can be prepared before the request.
export const instant = false;

export default async function AdminReportsRoute() {
  await requireAdminPage();
  return (
    <>
      <PageTitle title="Reports" note="Reported and hidden challenges. Hiding removes a challenge from the public library." />
      <AdminReportsPage />
    </>
  );
}
