'use client';

import { Share2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dateAndTime, money } from '@/lib/format';
import { useBillers } from '@/lib/hooks';
import { share } from '@/lib/share';
import { useLast } from '@/lib/use-last';
import type { Payment } from '@/lib/types';
import { Face } from './face';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Badge } from './ui/misc';

export const receiptText = (payment: Payment) =>
  [
    `RuuPay receipt (demo, play money)`,
    `${money(payment.amount)} from ${payment.senderName} to ${payment.recipientName}`,
    payment.note && `For: ${payment.note}`,
    dateAndTime(payment.createdAt),
    `Reference: ${payment.reference}`,
  ]
    .filter(Boolean)
    .join('\n');

export function Receipt({ payment: current, myId, onClose }: { payment: Payment | null; myId: number; onClose: () => void }) {
  const { data: billers } = useBillers();
  const path = usePathname();
  const payment = useLast(current);
  if (!payment) return null;
  const credit = payment.recipientId === myId;
  const [otherId, other] = credit ? [payment.senderId, payment.senderName] : [payment.recipientId, payment.recipientName];
  const failed = payment.status === 'FAILED';
  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && onClose()} title={credit ? 'Money received' : 'Payment'}>
      <div className="flex items-center gap-3.5">
        <Face id={otherId} name={other} className="size-11" />
        <div className="min-w-0 flex-1">
          <p className="text-muted">{credit ? 'From' : 'To'}</p>
          <p className="truncate text-lg leading-tight font-semibold">{other}</p>
        </div>
        <Badge tone={failed ? 'bad' : 'good'}>{failed ? 'Not paid' : 'Paid'}</Badge>
      </div>
      <p className="mt-5 text-4xl font-semibold tabular-nums">{money(payment.amount)}</p>
      <dl className="my-6 divide-y divide-line border-y border-line [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-medium [&_dd]:break-words [&_dt]:shrink-0 [&_dt]:text-muted [&>div]:flex [&>div]:justify-between [&>div]:gap-6 [&>div]:py-3">
        <div>
          <dt>When</dt>
          <dd>{dateAndTime(payment.createdAt)}</dd>
        </div>
        {payment.note && (
          <div>
            <dt>For</dt>
            <dd>{payment.note}</dd>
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
          <dd className="break-all">{payment.reference}</dd>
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
