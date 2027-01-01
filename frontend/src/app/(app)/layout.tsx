import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { IdleWatch } from '@/components/idle-watch';
import { LiveUpdates } from '@/components/live-updates';
import { PayProvider } from '@/components/pay-dialog';
import { SESSION_COOKIE } from '@/lib/session';

/** Pages for signed-in people. The backend checks the login again on every request. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await cookies()).has(SESSION_COOKIE)) redirect('/login');
  return (
    <LiveUpdates>
      <PayProvider>
        <AppShell>{children}</AppShell>
      </PayProvider>
      <IdleWatch />
    </LiveUpdates>
  );
}
