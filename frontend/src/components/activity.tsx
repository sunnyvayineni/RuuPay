'use client';

import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { money, when } from '@/lib/format';
import { explain } from '@/lib/ledger';
import type { LedgerEntry, Payment } from '@/lib/types';
import { Receipt } from './receipt';
import { Avatar } from './ui/misc';

type RowProps = { title: string; note: string; time: string; amount: number; credit: boolean; person?: boolean; detail?: string; onClick?: () => void };

export function Row({ title, note, time, amount, credit, person, detail, onClick }: RowProps) {
  const Icon = credit ? ArrowDownLeft : ArrowUpRight;
  const content = (
    <>
      {person ? (
        <Avatar name={title} className="size-11" />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-soft text-muted">
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg leading-snug font-semibold">{title}</span>
        <span className="block truncate text-muted">{note}</span>
        {detail && <span className="block text-sm break-all text-muted">{detail}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block text-lg leading-snug font-semibold tabular-nums', credit && 'text-good')}>
          {credit ? '+' : '−'}
          {money(amount)}
        </span>
        <span className="block text-muted">{time}</span>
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
              person={!!payment}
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
