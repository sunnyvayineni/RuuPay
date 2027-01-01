'use client';

import { ArrowDownLeft, HandCoins, KeyRound, MonitorSmartphone, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Empty, PageTitle, RowsSkeleton } from '@/components/ui/misc';
import { Section } from '@/components/ui/section';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { when } from '@/lib/format';
import { useNotices } from '@/lib/hooks';
import { noticeTitle } from '@/lib/notices';
import type { Notice } from '@/lib/types';

const KINDS: Record<Notice['kind'], { icon: LucideIcon; page: string; text?: string }> = {
  RECEIVED: { icon: ArrowDownLeft, page: '/ledger' },
  REQUESTED: { icon: HandCoins, page: '/requests' },
  DECLINED: { icon: X, page: '/requests' },
  SIGNED_IN: { icon: MonitorSmartphone, page: '/profile', text: 'If this wasn’t you, change your password.' },
  PASSWORD_CHANGED: { icon: KeyRound, page: '/profile', text: 'Your other devices were signed out.' },
  PIN_CHANGED: { icon: KeyRound, page: '/profile', text: 'If this wasn’t you, change your password.' },
};

export function NoticesPage() {
  const client = useQueryClient();
  const { data: notices } = useNotices();
  const [fresh, setFresh] = useState<Set<number>>(new Set()); // stay marked until the page is left
  const unread = notices
    ?.filter((notice) => notice.unread)
    .map((notice) => notice.id)
    .join();

  useEffect(() => {
    if (!unread) return;
    setFresh((old) => new Set([...old, ...unread.split(',').map(Number)]));
    api('notices/seen', { method: 'POST' }).then(
      () => client.invalidateQueries({ queryKey: ['notices'] }),
      () => {}
    );
  }, [unread, client]);

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Notifications" />
      {!notices ? (
        <Section>
          <RowsSkeleton rows={6} />
        </Section>
      ) : !notices.length ? (
        <Section>
          <Empty title="No notifications yet" text="You’ll see payments, requests and new sign-ins here." />
        </Section>
      ) : (
        <Section className="py-2 sm:py-2">
          <ul className="divide-y divide-line">
            {notices.map((notice) => {
              const { icon: Icon, page, text } = KINDS[notice.kind];
              const isNew = fresh.has(notice.id);
              return (
                <li key={notice.id}>
                  <Link href={page} className="-mx-4 flex items-start gap-3 px-4 py-3 hover:bg-soft active:bg-line sm:-mx-5 sm:px-5">
                    <span className={cn('mt-0.5 grid size-9 shrink-0 place-items-center rounded-full', isNew ? 'bg-haldi text-night' : 'bg-soft text-muted')}>
                      <Icon className="size-4.5" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-lg leading-snug', isNew && 'font-semibold')}>{noticeTitle(notice)}</span>
                      <span className="block text-sm text-muted">{notice.note ? `${when(notice.createdAt)}, ${notice.note}` : when(notice.createdAt)}</span>
                      {text && <span className="block text-sm text-muted">{text}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </div>
  );
}
