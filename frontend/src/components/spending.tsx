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
      <SectionTitle title="Your spending" />
      <div className="grid grid-cols-6 gap-2">
        {months.map((month, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={index === chosen}
            aria-label={`${longMonth.format(month.start)}: ${money(month.total)}`}
            onClick={() => setChosen(index)}
            className="group rounded-lg text-center"
          >
            <span className="flex h-28 items-end">
              <span
                className={cn('w-full rounded-md transition-colors', index === chosen ? 'bg-haldi' : 'bg-line group-hover:bg-muted/40')}
                style={{ height: `${Math.max(3, (month.total / highest) * 100)}%` }}
              />
            </span>
            <span className={cn('mt-1.5 block', index === chosen ? 'font-semibold' : 'text-muted')}>{shortMonth.format(month.start)}</span>
          </button>
        ))}
      </div>
      <p className="mt-5 text-lg">
        <span className="wide mr-2 text-2xl font-bold tabular-nums">{money(total)}</span>in {longMonth.format(start)}
      </p>
      <dl className="mt-3 grid gap-3">
        {parts.map((part) => (
          <div key={part.name}>
            <div className="flex justify-between gap-4 font-medium">
              <dt>{part.name}</dt>
              <dd className="tabular-nums">{shortMoney(part.total)}</dd>
            </div>
            <div className="mt-1 h-2 rounded-full bg-soft">
              <div className="h-full rounded-full bg-brand" style={{ width: `${(part.total / total) * 100}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </Section>
  );
}
