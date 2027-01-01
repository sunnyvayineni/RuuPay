'use client';

import { Share2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dateAndTime, money } from '@/lib/format';
import { useBillers } from '@/lib/hooks';
import { share } from '@/lib/share';
import type { Payment } from '@/lib/types';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Avatar, Badge } from './ui/misc';

export const receiptText = (payment: Payment) =>
  [
    `RuuPay receipt (demo, play money)`,
    `${money(payment.amount)} from ${payment.senderName} to ${payment.recipientName}`,
    payment.description && `For: ${payment.description}`,
    dateAndTime(payment.createdAt),
    `Reference: ${payment.transactionRef}`,
  ]
    .filter(Boolean)
    .join('\n');

const STATUS = {
  COMPLETED: { tone: 'good', text: 'Paid' },
  PENDING: { tone: 'wait', text: 'Waiting' },
  FAILED: { tone: 'bad', text: 'Not paid' },
  REVERSED: { tone: 'plain', text: 'Reversed' },
} as const;

export function Receipt({ payment, myId, onClose }: { payment: Payment | null; myId: number; onClose: () => void }) {
  const { data: billers } = useBillers();
  const path = usePathname();
  if (!payment) return null;
  const credit = payment.recipientUserId === myId;
  const [otherId, other] = credit ? [payment.senderUserId, payment.senderName] : [payment.recipientUserId, payment.recipientName];
  const status = STATUS[payment.status];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={credit ? 'Money received' : 'Payment'}>
      <div className="flex items-center gap-3.5">
        <Avatar name={other} className="size-12 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-muted">{credit ? 'From' : 'To'}</p>
          <p className="truncate text-lg leading-tight font-semibold">{other}</p>
        </div>
        <Badge tone={status.tone}>{status.text}</Badge>
      </div>
      <p className="wide mt-5 text-5xl font-bold tabular-nums">{money(payment.amount)}</p>
      <dl className="my-6 divide-y divide-line border-y border-line [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-medium [&_dd]:break-words [&_dt]:shrink-0 [&_dt]:text-muted [&>div]:flex [&>div]:justify-between [&>div]:gap-6 [&>div]:py-3">
        <div>
          <dt>When</dt>
          <dd>{dateAndTime(payment.createdAt)}</dd>
        </div>
        {payment.description && (
          <div>
            <dt>For</dt>
            <dd>{payment.description}</dd>
          </div>
        )}
        {payment.failureReason && (
          <div>
            <dt>Reason</dt>
            <dd>{payment.failureReason}</dd>
          </div>
        )}
        <div>
          <dt>Reference</dt>
          <dd className="break-all">{payment.transactionRef}</dd>
        </div>
      </dl>
      <div className="flex gap-3">
        <Button look="outline" size="lg" className="flex-1" onClick={() => share(receiptText(payment))}>
          <Share2 /> Share
        </Button>
        {billers && !billers.some((biller) => biller.id === otherId) && path !== `/people/${otherId}` && (
          <Button asChild size="lg" className="flex-1">
            <Link href={`/people/${otherId}`}>All payments</Link>
          </Button>
        )}
      </div>
    </Dialog>
  );
}
