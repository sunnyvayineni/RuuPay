'use client';

import { ArrowDownLeft, HandCoins, KeyRound, MonitorSmartphone, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Empty, PageTitle, Skeleton } from '@/components/ui/misc';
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
  SIGNED_IN: { icon: MonitorSmartphone, page: '/profile', text: 'Not you? Change your password.' },
  PASSWORD_CHANGED: { icon: KeyRound, page: '/profile', text: 'Other devices were signed out.' },
  PIN_CHANGED: { icon: KeyRound, page: '/profile', text: 'Not you? Change your password.' },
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
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Notifications" />
      {!notices ? (
        <Skeleton className="h-64" />
      ) : !notices.length ? (
        <Empty title="Nothing new" text="Money you receive, requests and new sign-ins appear here." />
      ) : (
        <ul className="-mx-3">
          {notices.map((notice) => {
            const { icon: Icon, page, text } = KINDS[notice.kind];
            const isNew = fresh.has(notice.id);
            return (
              <li key={notice.id}>
                <Link href={page} className="flex items-start gap-3.5 rounded-lg px-3 py-3 hover:bg-soft">
                  <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', isNew ? 'bg-haldi text-night' : 'bg-soft text-muted')}>
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-lg leading-snug', isNew ? 'font-bold' : 'font-semibold')}>{noticeTitle(notice)}</span>
                    <span className="block text-muted">{notice.note ?? text}</span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-muted">{when(notice.createdAt)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
