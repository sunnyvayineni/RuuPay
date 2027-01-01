'use client';

import { Landmark } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { money, when } from '@/lib/format';
import { explain } from '@/lib/ledger';
import type { LedgerEntry, Payment } from '@/lib/types';
import { Face } from './face';
import { Receipt } from './receipt';

type RowProps = { title: string; note: string; time: string; amount: number; credit: boolean; other?: number; detail?: string; onClick?: () => void };

/** `other`: the person or company on the other side. Without one, the money came from or went to the bank. */
export function Row({ title, note, time, amount, credit, other, detail, onClick }: RowProps) {
  const content = (
    <>
      {other ? (
        <Face id={other} name={title} />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted">
          <Landmark className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg leading-snug font-medium">{title}</span>
        <span className="block truncate text-sm text-muted">{note || time}</span>
        {detail && <span className="block text-sm break-all text-muted">{detail}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block text-lg leading-snug font-semibold tabular-nums', credit && 'text-good')}>
          {credit ? '+' : '−'}
          {money(amount)}
        </span>
        {note && <span className="block text-sm text-muted">{time}</span>}
      </span>
    </>
  );
  const look = '-mx-4 flex w-[calc(100%+2rem)] items-center gap-3 px-4 py-2.5 text-left sm:-mx-5 sm:w-[calc(100%+2.5rem)] sm:px-5';
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} className={cn(look, 'hover:bg-soft active:bg-soft')}>
          {content}
        </button>
      ) : (
        <div className={look}>{content}</div>
      )}
    </li>
  );
}

/** Who is on the other side of a payment */
export const otherSide = (payment: Payment, myId: number) => (payment.senderId === myId ? payment.recipientId : payment.senderId);

/** The newest money that moved */
export function Activity({ entries, payments, myId, limit }: { entries: LedgerEntry[]; payments: Payment[]; myId: number; limit: number }) {
  const [open, setOpen] = useState<Payment | null>(null);
  return (
    <>
      <ul>
        {entries.slice(0, limit).map((entry) => {
          const payment = payments.find((p) => p.reference === entry.reference);
          return (
            <Row
              key={entry.no}
              {...explain(entry, payments)}
              other={payment && otherSide(payment, myId)}
              time={when(entry.createdAt)}
              amount={entry.amount}
              credit={entry.kind === 'CREDIT'}
              onClick={payment && (() => setOpen(payment))}
            />
          );
        })}
      </ul>
      <Receipt payment={open} myId={myId} onClose={() => setOpen(null)} />
    </>
  );
}
