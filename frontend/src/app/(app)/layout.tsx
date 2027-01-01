import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { LiveUpdates } from '@/components/live-updates';
import { SESSION_COOKIE } from '@/lib/session';

/** Pages for signed-in people. The backend checks the login again on every request. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await cookies()).has(SESSION_COOKIE)) redirect('/login');
  return (
    <LiveUpdates>
      <AppShell>{children}</AppShell>
    </LiveUpdates>
  );
}
