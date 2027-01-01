import { ArrowDownLeft, ArrowUpRight, Clock, X } from 'lucide-react';
import { money, when } from '@/lib/format';
import { explain } from '@/lib/ledger';
import type { LedgerEntry, Payment } from '@/lib/types';
import { cn } from '@/lib/cn';
import { Badge } from './ui/misc';

type RowProps = { title: string; note: string; date: string; amount: number; credit: boolean; status?: Payment['status'] };

function Row({ title, note, date, amount, credit, status = 'COMPLETED' }: RowProps) {
  const Icon = status === 'PENDING' ? Clock : status === 'FAILED' ? X : credit ? ArrowDownLeft : ArrowUpRight;
  const done = status === 'COMPLETED';
  return (
    <li className="flex items-center gap-3.5 py-3.5">
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full',
          status === 'PENDING' ? 'bg-marigold-soft text-marigold-ink' : status === 'FAILED' ? 'bg-danger-soft text-danger' : credit ? 'bg-brand-soft text-brand' : 'bg-soft text-muted'
        )}
      >
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="truncate text-sm text-muted">{[when(date), note].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="text-right">
        <p className={cn('font-semibold tabular-nums', done && credit && 'text-brand', !done && 'text-muted')}>
          {credit ? '+' : '−'}
          {money(amount)}
        </p>
        {status === 'PENDING' && <Badge tone="wait">Waiting</Badge>}
        {status === 'FAILED' && <Badge tone="bad">Not paid</Badge>}
      </div>
    </li>
  );
}

/** Money that moved, with the payments that are still waiting on top */
export function Activity({ entries, payments, myId, limit }: { entries: LedgerEntry[]; payments: Payment[]; myId: number; limit: number }) {
  const moved = new Set(entries.map((entry) => entry.transactionRef));
  const waiting = payments.filter((payment) => payment.status === 'PENDING' && !moved.has(payment.transactionRef));
  return (
    <ul className="-my-2 divide-y divide-line">
      {waiting.map((payment) => (
        <PaymentRow key={payment.transactionRef} payment={payment} credit={payment.recipientUserId === myId} />
      ))}
      {entries.slice(0, limit).map((entry) => {
        const { title, note } = explain(entry, payments);
        return (
          <Row key={entry.entryId} title={title} note={note} date={entry.timestamp} amount={entry.amount} credit={entry.entryType === 'CREDIT'} />
        );
      })}
    </ul>
  );
}

export function PaymentRow({ payment, credit }: { payment: Payment; credit: boolean }) {
  return (
    <Row
      title={credit ? `From ${payment.senderUsername}` : `To ${payment.recipientUsername}`}
      note={payment.status === 'FAILED' ? (payment.failureReason ?? '') : (payment.description ?? '')}
      date={payment.createdAt}
      amount={payment.amount}
      credit={credit}
      status={payment.status}
    />
  );
}
