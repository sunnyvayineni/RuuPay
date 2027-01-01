'use client';

import { ArrowLeft, Bell, HandCoins, House, ReceiptText, ScanLine, ScrollText } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useNotices, useProfile } from '@/lib/hooks';
import { ConnectionNote } from './live-updates';
import { Logo } from './logo';
import { useToPay } from './request-list';
import { Avatar } from './ui/misc';

const PAGES = [
  { href: '/dashboard', name: 'Home' },
  { href: '/send', name: 'Pay' },
  { href: '/scan', name: 'Scan' },
  { href: '/requests', name: 'Requests' },
  { href: '/bills', name: 'Bills' },
  { href: '/wallet', name: 'Wallet' },
  { href: '/ledger', name: 'History' },
];

/** The bar at the bottom of a phone. Paying starts from Home, the profile opens from the top. */
const ON_PHONE = [
  { href: '/dashboard', name: 'Home', icon: House },
  { href: '/requests', name: 'Requests', icon: HandCoins },
  { href: '/scan', name: 'Scan', icon: ScanLine },
  { href: '/bills', name: 'Bills', icon: ReceiptText },
  { href: '/ledger', name: 'History', icon: ScrollText },
];

const TITLES: Record<string, string> = {
  ...Object.fromEntries(PAGES.map(({ href, name }) => [href, name])),
  '/scan': 'Scan and pay',
  '/bills': 'Recharge and bills',
  '/notices': 'Notifications',
  '/profile': 'Profile',
};

const Count = ({ value, className }: { value: number; className?: string }) =>
  value > 0 && (
    <span
      className={cn('grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[0.6875rem] font-semibold text-white dark:text-night', className)}
    >
      {value}
    </span>
  );

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me } = useProfile();
  const toPay = useToPay().length;
  const unread = useNotices().data?.filter((notice) => notice.unread).length ?? 0;

  const isHome = path === '/dashboard';

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a href="#content" className="fixed top-2 left-2 z-30 rounded-lg bg-brand px-4 py-2.5 font-semibold text-on-brand not-focus:sr-only">
        Skip to content
      </a>
      <header className="sticky top-0 z-20 bg-top pt-[env(safe-area-inset-top)] print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-6">
          {/* On a phone: who I am on Home, and the way back everywhere else */}
          {isHome ? (
            <Link href="/profile" aria-label="Profile" className="flex h-full min-w-0 flex-1 items-center gap-2.5 active:opacity-70 lg:hidden">
              <Avatar name={me?.fullName ?? ''} className="size-9 bg-surface text-ink dark:bg-brand-soft" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-lg font-semibold">{me?.fullName}</span>
                <span className="block truncate text-sm">{me && `${me.payId}@ruupay`}</span>
              </span>
            </Link>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1 lg:hidden">
              <Link href="/dashboard" aria-label="Back to Home" className="-ml-2.5 grid size-11 place-items-center rounded-full active:bg-ink/15">
                <ArrowLeft className="size-5.5" />
              </Link>
              <p aria-hidden className="truncate text-xl font-semibold">
                {TITLES[path] ?? 'Payments'}
              </p>
            </div>
          )}
          <div className="mr-5 max-lg:hidden">
            <Logo href="/dashboard" />
          </div>
          <nav aria-label="Pages" className="flex h-full flex-1 gap-6 max-lg:hidden">
            {PAGES.map(({ href, name }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? 'page' : undefined}
                className={cn(
                  'flex h-full items-center gap-1.5 border-y-3 border-transparent',
                  path === href ? 'border-b-ink font-semibold' : 'hover:border-b-ink/25'
                )}
              >
                {name}
                {href === '/requests' && <Count value={toPay} />}
              </Link>
            ))}
          </nav>
          <Link
            href="/notices"
            aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
            className="relative -mr-2.5 grid size-11 place-items-center rounded-full hover:bg-ink/8 active:bg-ink/15 lg:mr-0"
          >
            <Bell className="size-5.5" strokeWidth={1.9} />
            <Count value={unread} className="absolute top-0 right-0" />
          </Link>
          <Link href="/profile" aria-current={path === '/profile' ? 'page' : undefined} className="flex items-center gap-2 max-lg:hidden">
            <Avatar name={me?.fullName ?? ''} className="size-8 bg-surface text-sm text-ink dark:bg-brand-soft" />
            {me?.fullName.split(' ')[0] ?? 'Profile'}
          </Link>
        </div>
        <ConnectionNote />
      </header>

      <main
        id="content"
        tabIndex={-1}
        className={cn('mx-auto w-full max-w-5xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none sm:px-6 sm:pt-6 lg:pb-12', !isHome && 'pt-2')}
      >
        {children}
      </main>

      <nav
        aria-label="Pages"
        className="fixed inset-x-0 bottom-0 z-20 grid print:hidden grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {ON_PHONE.map(({ href, name, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? 'page' : undefined}
            className={cn(
              'relative flex h-14 flex-col items-center justify-end gap-0.5 pb-1.5 text-[0.6875rem] text-muted transition-[scale] active:scale-90',
              path === href && 'font-semibold text-ink'
            )}
          >
            {href === '/scan' ? (
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-haldi text-night">
                <Icon className="size-6" />
              </span>
            ) : (
              <Icon className="size-5.5" strokeWidth={path === href ? 2.4 : 1.9} />
            )}
            <span className={href === '/scan' ? 'sr-only' : undefined}>{name}</span>
            {href === '/requests' && <Count value={toPay} className="absolute top-1.5 left-[calc(50%+0.35rem)]" />}
          </Link>
        ))}
      </nav>
    </div>
  );
}
