'use client';

import { ArrowDownLeft, ArrowUpRight, Clock, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { money, when } from '@/lib/format';
import { explain } from '@/lib/ledger';
import type { LedgerEntry, Payment } from '@/lib/types';
import { Receipt } from './receipt';
import { Avatar, Badge } from './ui/misc';

type RowProps = {
  title: string;
  note: string;
  date: string;
  amount: number;
  credit: boolean;
  person?: boolean;
  status?: Payment['status'];
  onClick?: () => void;
};

function Row({ title, note, date, amount, credit, person, status = 'COMPLETED', onClick }: RowProps) {
  const Icon = status === 'PENDING' ? Clock : status === 'FAILED' ? X : credit ? ArrowDownLeft : ArrowUpRight;
  const done = status === 'COMPLETED';
  const content = (
    <>
      {person && done ? (
        <Avatar name={title} />
      ) : (
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-full',
            status === 'PENDING' ? 'bg-marigold-soft text-marigold-ink' : status === 'FAILED' ? 'bg-danger-soft text-danger' : 'bg-soft text-muted'
          )}
        >
          <Icon className="size-4.5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-sm text-muted">{[when(date), note].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="text-right">
        <span className={cn('block font-semibold tabular-nums', done && credit && 'text-brand', !done && 'text-muted')}>
          {credit ? '+' : '−'}
          {money(amount)}
        </span>
        {status === 'PENDING' && <Badge tone="wait">Waiting</Badge>}
        {status === 'FAILED' && <Badge tone="bad">Not paid</Badge>}
      </span>
    </>
  );
  const look = '-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3.5 rounded-xl px-3 py-3 text-left';
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} className={cn(look, 'transition-colors hover:bg-soft')}>
          {content}
        </button>
      ) : (
        <div className={look}>{content}</div>
      )}
    </li>
  );
}

function paymentRow(payment: Payment, myId: number): RowProps {
  const credit = payment.recipientUserId === myId;
  return {
    title: credit ? payment.senderName : payment.recipientName,
    note: (payment.status === 'FAILED' ? payment.failureReason : payment.description) ?? '',
    date: payment.createdAt,
    amount: payment.amount,
    credit,
    person: true,
    status: payment.status,
  };
}

/** Money that moved, with the payments that are still waiting on top */
export function Activity({ entries, payments, myId, limit }: { entries: LedgerEntry[]; payments: Payment[]; myId: number; limit: number }) {
  const [open, setOpen] = useState<Payment | null>(null);
  const moved = new Set(entries.map((entry) => entry.transactionRef));
  const waiting = payments.filter((payment) => payment.status === 'PENDING' && !moved.has(payment.transactionRef));
  return (
    <>
      <ul className="-my-2">
        {waiting.map((payment) => (
          <Row key={payment.transactionRef} {...paymentRow(payment, myId)} onClick={() => setOpen(payment)} />
        ))}
        {entries.slice(0, limit).map((entry) => {
          const payment = payments.find((p) => p.transactionRef === entry.transactionRef);
          return (
            <Row
              key={entry.entryId}
              {...explain(entry, payments)}
              person={!!payment}
              date={entry.timestamp}
              amount={entry.amount}
              credit={entry.entryType === 'CREDIT'}
              onClick={payment && (() => setOpen(payment))}
            />
          );
        })}
      </ul>
      <Receipt payment={open} myId={myId} onClose={() => setOpen(null)} />
    </>
  );
}
