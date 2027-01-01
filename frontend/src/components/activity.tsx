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
  time: string;
  amount: number;
  credit: boolean;
  person?: boolean;
  status?: Payment['status'];
  detail?: string;
  onClick?: () => void;
};

export function Row({ title, note, time, amount, credit, person, status = 'COMPLETED', detail, onClick }: RowProps) {
  const Icon = status === 'PENDING' ? Clock : status === 'FAILED' ? X : credit ? ArrowDownLeft : ArrowUpRight;
  const done = status === 'COMPLETED';
  const content = (
    <>
      {person && done ? (
        <Avatar name={title} className="size-11" />
      ) : (
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full',
            status === 'PENDING' ? 'bg-haldi-soft text-haldi-ink' : status === 'FAILED' ? 'bg-danger-soft text-danger' : 'bg-soft text-muted'
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg leading-snug font-semibold">{title}</span>
        <span className="block truncate text-muted">{note}</span>
        {detail && <span className="block text-sm break-all text-muted">{detail}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block text-lg leading-snug font-semibold tabular-nums', done && credit && 'text-good', !done && 'text-muted')}>
          {credit ? '+' : '−'}
          {money(amount)}
        </span>
        {status === 'PENDING' ? <Badge tone="wait">Waiting</Badge> : status === 'FAILED' ? <Badge tone="bad">Not paid</Badge> : <span className="block text-muted">{time}</span>}
      </span>
    </>
  );
  const look = '-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3.5 rounded-lg px-3 py-2.5 text-left';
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

export function paymentRow(payment: Payment, myId: number): RowProps {
  const credit = payment.recipientUserId === myId;
  return {
    title: credit ? payment.senderName : payment.recipientName,
    note: (payment.status === 'FAILED' ? payment.failureReason : payment.description) ?? '',
    time: when(payment.createdAt),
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
      <ul>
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
              time={when(entry.timestamp)}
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
