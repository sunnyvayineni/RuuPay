'use client';

import { ArrowUpRight, Plus, Receipt } from 'lucide-react';
import Link from 'next/link';
import { Activity } from '@/components/activity';
import { BalanceCard } from '@/components/balance-card';
import { BalanceChart } from '@/components/balance-chart';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Empty, Skeleton } from '@/components/ui/misc';
import { money } from '@/lib/format';
import { useLedger, usePayments, useProfile } from '@/lib/hooks';
import type { LedgerEntry } from '@/lib/types';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

function total(entries: LedgerEntry[], type: LedgerEntry['entryType']) {
  const since = Date.now() - THIRTY_DAYS;
  return entries
    .filter((entry) => entry.entryType === type && !entry.transactionRef.startsWith('INIT-') && Date.parse(entry.timestamp) > since)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export function DashboardPage() {
  const { data: me } = useProfile();
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();

  return (
    <div className="grid grid-cols-1 gap-5">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{me ? `Hello, ${me.fullName.split(' ')[0]}` : 'Hello'}</h1>

      <div className="grid gap-5 md:grid-cols-[1.6fr_1fr]">
        <BalanceCard>
          <Button asChild look="light">
            <Link href="/send">
              <ArrowUpRight /> Send money
            </Link>
          </Button>
          <Button asChild look="glass">
            <Link href="/wallet">
              <Plus /> Add money
            </Link>
          </Button>
        </BalanceCard>

        <Card className="flex flex-col justify-center gap-5">
          <div>
            <p className="text-sm text-muted">Money in, last 30 days</p>
            {entries ? <p className="mt-0.5 text-2xl font-semibold tracking-tight text-brand tabular-nums">{money(total(entries, 'CREDIT'))}</p> : <Skeleton className="mt-1 h-8 w-32" />}
          </div>
          <hr className="border-line" />
          <div>
            <p className="text-sm text-muted">Money out, last 30 days</p>
            {entries ? <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{money(total(entries, 'DEBIT'))}</p> : <Skeleton className="mt-1 h-8 w-32" />}
          </div>
        </Card>
      </div>

      {entries && entries.length > 1 && (
        <Card>
          <CardHeader title="Your balance over time" />
          <BalanceChart newestFirst={entries} />
        </Card>
      )}

      <Card>
        <CardHeader title="Recent activity">
          <Link href="/ledger" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
            See all
          </Link>
        </CardHeader>
        {!entries || !me ? (
          <div className="grid gap-3">
            {[1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-14" />
            ))}
          </div>
        ) : entries.length || payments.length ? (
          <Activity entries={entries} payments={payments} myId={me.id} limit={6} />
        ) : (
          <Empty icon={<Receipt />} title="Nothing here yet" text="Your payments appear here the moment they happen." />
        )}
      </Card>
    </div>
  );
}
