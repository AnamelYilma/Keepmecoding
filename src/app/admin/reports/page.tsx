import type { Metadata } from 'next';
import AdminReportsPage from './AdminReportsPage';

export const metadata: Metadata = {
  title: 'Reports | Keep Me Coding',
  robots: { index: false },
};

// The proxy requires sign-in, and the reports API answers only the site admin.
export default function AdminReportsRoute() {
  return <AdminReportsPage />;
}
