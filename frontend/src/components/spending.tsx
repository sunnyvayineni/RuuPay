'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { money, shortMoney } from '@/lib/format';
import { useBillers, usePayments, useProfile } from '@/lib/hooks';
import type { Payment } from '@/lib/types';
import { KINDS } from './biller-kinds';
import { Section, SectionTitle } from './ui/section';

const MONTHS = 6;
const shortMonth = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const longMonth = new Intl.DateTimeFormat('en-IN', { month: 'long' });

const sum = (payments: Payment[]) => payments.reduce((total, payment) => total + payment.amount, 0);

/** What I paid in the last months, and for what */
export function Spending() {
  const { data: me } = useProfile();
  const { data: payments } = usePayments();
  const { data: billers } = useBillers();
  const [chosen, setChosen] = useState(MONTHS - 1);
  if (!me || !payments || !billers) return null;
  const mine = payments.filter((payment) => payment.senderId === me.id && payment.status === 'COMPLETED');
  if (!mine.length) return null;

  const now = new Date();
  const months = Array.from({ length: MONTHS }, (_, index) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - index), 1);
    const paid = mine.filter(({ createdAt }) => {
      const date = new Date(createdAt);
      return date.getFullYear() === start.getFullYear() && date.getMonth() === start.getMonth();
    });
    return { start, paid, total: sum(paid) };
  });
  const highest = Math.max(1, ...months.map((month) => month.total));
  const { start, paid, total } = months[chosen];

  const groups = Map.groupBy(paid, ({ recipientId }) => billers.find((biller) => biller.id === recipientId)?.billerKind);
  const parts = [...groups].map(([kind, group]) => ({ name: kind ? KINDS[kind].name : 'People', total: sum(group) })).toSorted((a, b) => b.total - a.total);

  return (
    <Section>
      <SectionTitle title="Spending" />
      <div className="grid grid-cols-6">
        {months.map((month, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={index === chosen}
            aria-label={`${longMonth.format(month.start)}: ${money(month.total)}`}
            onClick={() => setChosen(index)}
            className="group text-center"
          >
            <span className="flex h-24 items-end">
              <span
                className={cn('mx-auto w-7 rounded-t transition-colors', index === chosen ? 'bg-haldi' : 'bg-line group-hover:bg-muted/40')}
                style={{ height: `${Math.max(3, (month.total / highest) * 100)}%` }}
              />
            </span>
            <span className={cn('mt-1 block border-t border-line pt-1 text-sm', index === chosen ? 'font-semibold' : 'text-muted')}>
              {shortMonth.format(month.start)}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-3">
        <span className="mr-1.5 text-2xl font-semibold tabular-nums">{money(total)}</span>spent in {longMonth.format(start)}
      </p>
      <dl className="mt-3 grid gap-3">
        {parts.map((part) => (
          <div key={part.name}>
            <div className="flex justify-between gap-4">
              <dt>{part.name}</dt>
              <dd className="tabular-nums">{shortMoney(part.total)}</dd>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-soft">
              <div className="h-full rounded-full bg-brand" style={{ width: `${(part.total / total) * 100}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </Section>
  );
}
