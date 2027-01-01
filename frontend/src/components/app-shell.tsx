'use client';

import { HandCoins, House, ReceiptText, ScanLine, ScrollText } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useProfile } from '@/lib/hooks';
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

const Count = ({ value, className }: { value: number; className?: string }) =>
  value > 0 && <span className={cn('grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-semibold text-white', className)}>{value}</span>;

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me } = useProfile();
  const toPay = useToPay().length;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-20 bg-haldi">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-8">
          <Logo href="/dashboard" />
          <nav aria-label="Pages" className="flex gap-1 max-lg:hidden">
            {PAGES.map(({ href, name }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? 'page' : undefined}
                className={cn('flex h-10 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors', path === href ? 'bg-ink text-white' : 'hover:bg-ink/8')}
              >
                {name}
                {href === '/requests' && <Count value={toPay} />}
              </Link>
            ))}
          </nav>
          <Link href="/profile" aria-current={path === '/profile' ? 'page' : undefined} className="-mr-1.5 flex items-center gap-2.5 rounded-full p-1.5 font-medium hover:bg-ink/8 sm:pl-4">
            <span className="max-sm:sr-only">{me?.fullName.split(' ')[0] ?? 'Profile'}</span>
            <Avatar name={me?.fullName ?? ''} className="size-9 bg-white text-ink" />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-32 sm:px-8 lg:pt-12 lg:pb-16">{children}</main>

      <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {ON_PHONE.map(({ href, name, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? 'page' : undefined}
            className={cn('relative flex h-16 flex-col items-center justify-end gap-1 pb-2 text-xs font-medium text-muted', path === href && 'font-semibold text-ink')}
          >
            {href === '/scan' ? (
              <span className="grid h-10 w-15 shrink-0 place-items-center rounded-lg bg-haldi text-ink">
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
