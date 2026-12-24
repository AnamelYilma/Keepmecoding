import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';
import AppNav from '@/components/navigation/AppNav';
import AdminMenu from '@/components/admin/AdminMenu';
import { requireAdminPage } from '@/lib/admin/data';
import styles from './admin.module.css';

export const metadata: Metadata = {
  title: 'Admin | Keep Me Coding',
  robots: { index: false },
};

// Every admin page reads live data after a role check, so none of it can be prepared in advance.
export const instant = false;

// This check only hides the frame. Layouts do not run again on navigation, so every page checks the role itself.
async function AdminShell({ children }: { children: ReactNode }) {
  await requireAdminPage();
  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col bg-canvas font-sans text-foreground">
      <AppNav />
      <div className={styles.shell}>
        <AdminMenu className={styles.menu} />
        <main className="pt-2 lg:pt-6">{children}</main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="min-h-dvh bg-canvas p-8 text-center text-sm text-secondary">Loading...</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
