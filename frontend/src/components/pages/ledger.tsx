'use client';

import { Download, ScrollText, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { inputClass } from '@/components/ui/field';
import { Empty, PageTitle, Skeleton } from '@/components/ui/misc';
import { Choice } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import { money, when } from '@/lib/format';
import { useLedger, usePayments } from '@/lib/hooks';
import { explain, findBrokenEntry } from '@/lib/ledger';
import type { LedgerEntry, Payment } from '@/lib/types';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

function total(entries: LedgerEntry[], type: LedgerEntry['entryType']) {
  const since = Date.now() - THIRTY_DAYS;
  return entries
    .filter((entry) => entry.entryType === type && !entry.transactionRef.startsWith('INIT-') && Date.parse(entry.timestamp) > since)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

type Filter = 'ALL' | 'CREDIT' | 'DEBIT';

function download(entries: LedgerEntry[], payments: Payment[]) {
  const cell = (value: string | number) => {
    const text = String(value);
    // A spreadsheet would run a text that starts like this as a formula
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = entries.map((e) => {
    const { title, note } = explain(e, payments);
    return [e.timestamp, title, note, e.entryType, e.amount, e.balanceAfter, e.transactionRef, e.checksumHash];
  });
  const lines = [['Time', 'What', 'Note', 'Type', 'Amount', 'Balance', 'Reference', 'Fingerprint'], ...rows].map((row) => row.map(cell).join(','));
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'ruupay-ledger.csv' });
  link.click();
  URL.revokeObjectURL(url);
}

export function LedgerPage() {
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');

  const wanted = search.trim().toLowerCase();
  const shown = entries
    ?.filter((entry) => filter === 'ALL' || entry.entryType === filter)
    .map((entry) => ({ entry, ...explain(entry, payments) }))
    .filter(({ entry, title, note }) => `${title} ${note} ${entry.transactionRef}`.toLowerCase().includes(wanted));

  return (
    <>
      <PageTitle title="History" text="Every rupee that came in or went out.">
        <Button look="outline" disabled={!shown?.length} onClick={() => download(shown!.map(({ entry }) => entry), payments)}>
          <Download /> Download
        </Button>
      </PageTitle>

      <div className="mb-5 grid grid-cols-2 gap-5">
        {(['CREDIT', 'DEBIT'] as const).map((type) => (
          <Card key={type}>
            <p className="text-sm text-muted">{type === 'CREDIT' ? 'Money in' : 'Money out'}, last 30 days</p>
            {entries ? (
              <p className={cn('mt-0.5 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl', type === 'CREDIT' && 'text-brand')}>{money(total(entries, type))}</p>
            ) : (
              <Skeleton className="mt-1 h-8 w-32" />
            )}
          </Card>
        ))}
      </div>

      <Check entries={entries} />

      <Card className="mt-5 p-0 sm:p-0">
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <Choice label="Show" value={filter} onValue={setFilter} options={{ ALL: 'All', CREDIT: 'In', DEBIT: 'Out' }} />
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search the ledger</span>
            <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-muted" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" className={cn(inputClass, 'h-11 pl-10 text-sm')} />
          </label>
        </div>

        {!shown ? (
          <Skeleton className="m-4 h-48" />
        ) : !shown.length ? (
          <Empty icon={<ScrollText />} title="No entries" text={entries?.length ? 'Nothing matches your search.' : 'Your first payment appears here.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted [&_th]:px-5 [&_th]:py-3 [&_th]:font-medium">
                  <th>What</th>
                  <th className="max-sm:hidden">When</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right max-sm:hidden">Balance</th>
                  <th className="max-lg:hidden">Fingerprint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line [&_td]:px-5 [&_td]:py-3.5">
                {shown.map(({ entry, title, note }) => {
                  const credit = entry.entryType === 'CREDIT';
                  return (
                    <tr key={entry.entryId}>
                      <td>
                        <p className="font-medium">{title}</p>
                        <p className="max-w-56 truncate text-muted">{note}</p>
                        <p className="text-muted sm:hidden">{when(entry.timestamp)}</p>
                      </td>
                      <td className="whitespace-nowrap text-muted max-sm:hidden">{when(entry.timestamp)}</td>
                      <td className={cn('text-right font-semibold whitespace-nowrap tabular-nums', credit && 'text-brand')}>
                        {credit ? '+' : '−'}
                        {money(entry.amount)}
                      </td>
                      <td className="text-right whitespace-nowrap tabular-nums max-sm:hidden">{money(entry.balanceAfter)}</td>
                      <td className="font-mono text-xs text-muted max-lg:hidden" title={entry.checksumHash}>
                        {entry.checksumHash.slice(0, 12)}…
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

/** Recalculates the whole chain in the browser whenever it changes */
function Check({ entries }: { entries?: LedgerEntry[] }) {
  const [result, setResult] = useState<{ entries: LedgerEntry[]; broken: LedgerEntry | null } | null>(null);
  useEffect(() => {
    if (!entries) return;
    let current = true;
    findBrokenEntry(entries).then((broken) => current && setResult({ entries, broken }));
    return () => {
      current = false;
    };
  }, [entries]);

  if (!entries || result?.entries !== entries) return <Skeleton className="h-[4.75rem] rounded-card" />;
  const { broken } = result;
  const Icon = broken ? ShieldAlert : ShieldCheck;
  return (
    <div role="status" className={cn('flex items-center gap-4 rounded-card p-4 px-5', broken ? 'bg-danger-soft text-danger' : 'bg-brand-soft text-brand')}>
      <Icon className="size-7 shrink-0" />
      <div>
        <p className="font-semibold">{broken ? 'This ledger was changed' : entries.length === 1 ? 'Your entry is intact' : `All ${entries.length} entries are intact`}</p>
        <p className="text-sm opacity-85">
          {broken ? `The fingerprint of entry ${broken.entryId} does not match.` : 'Your browser just recalculated every fingerprint and compared it.'}
        </p>
      </div>
    </div>
  );
}
