'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dateAndTime, money, shortDate, shortMoney, shortTime } from '@/lib/format';
import type { LedgerEntry } from '@/lib/types';

/** The balance after each of the last 30 movements */
export function BalanceChart({ newestFirst }: { newestFirst: LedgerEntry[] }) {
  const points = newestFirst
    .slice(0, 30)
    .toReversed()
    .map((entry, index) => ({ index, balance: entry.balanceAfter, date: entry.timestamp }));
  const oneDay = points.length > 0 && new Date(points[0].date).toDateString() === new Date(points[points.length - 1].date).toDateString();
  const label = (index: number) => (points[index] ? (oneDay ? shortTime : shortDate)(points[index].date) : '');

  return (
    <div className="h-56" role="img" aria-label={`Balance over the last ${points.length} movements`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="balance" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="index" tickFormatter={label} tickLine={false} axisLine={false} minTickGap={48} tick={{ fontSize: 12, fill: 'var(--color-muted)' }} />
          <YAxis domain={['auto', 'auto']} tickFormatter={shortMoney} width={72} tickLine={false} axisLine={false} tickCount={4} tick={{ fontSize: 12, fill: 'var(--color-muted)' }} />
          <Tooltip
            cursor={{ stroke: 'var(--color-muted)', strokeDasharray: '3 3' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-lg">
                  <p className="font-semibold tabular-nums">{money(payload[0].payload.balance)}</p>
                  <p className="text-muted">{dateAndTime(payload[0].payload.date)}</p>
                </div>
              ) : null
            }
          />
          <Area type="stepAfter" dataKey="balance" stroke="var(--color-brand)" strokeWidth={2} fill="url(#balance)" isAnimationActive={false} activeDot={{ r: 4 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
