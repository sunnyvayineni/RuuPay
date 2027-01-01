'use client';

import { ArrowUpRight, LayoutDashboard, LogOut, ScrollText, UserRound, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useProfile } from '@/lib/hooks';
import { Logo } from './logo';
import { Avatar } from './ui/misc';

const PAGES = [
  { href: '/dashboard', name: 'Home', icon: LayoutDashboard },
  { href: '/send', name: 'Send', icon: ArrowUpRight },
  { href: '/wallet', name: 'Wallet', icon: Wallet },
  { href: '/ledger', name: 'Ledger', icon: ScrollText },
  { href: '/profile', name: 'Profile', icon: UserRound },
];

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.assign('/login'); // a full load also clears the data of this account
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me } = useProfile();

  const links = (className: string, active: string) =>
    PAGES.map(({ href, name, icon: Icon }) => (
      <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={cn(className, path === href && active)}>
        <Icon className="size-5" />
        {name}
      </Link>
    ));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-5 lg:flex">
        <Logo href="/dashboard" />
        <nav aria-label="Pages" className="mt-8 grid gap-1">
          {links(
            'flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-soft hover:text-ink',
            'bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand'
          )}
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t border-line pt-4">
          <Avatar name={me?.fullName ?? ''} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{me?.fullName}</p>
            <p className="truncate text-muted">{me && `@${me.username}`}</p>
          </div>
          <button type="button" onClick={logout} aria-label="Sign out" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
          <Logo href="/dashboard" />
          <button type="button" onClick={logout} aria-label="Sign out" className="grid size-10 place-items-center rounded-lg text-muted">
            <LogOut className="size-5" />
          </button>
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 sm:px-8 lg:pt-10 lg:pb-12">{children}</main>
      </div>

      <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {links('flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted', 'text-brand')}
      </nav>
    </div>
  );
}
