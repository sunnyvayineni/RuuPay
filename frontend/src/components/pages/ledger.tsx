'use client';

import { Download, Printer, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { otherSide, Row } from '@/components/activity';
import { Receipt } from '@/components/receipt';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { Empty, PageTitle, RowsSkeleton, Skeleton } from '@/components/ui/misc';
import { Section } from '@/components/ui/section';
import { Choice } from '@/components/ui/tabs';
import { cn } from '@/lib/cn';
import { dayName, money, shortTime } from '@/lib/format';
import { useLedger, usePayments, useProfile } from '@/lib/hooks';
import { explain, findBrokenEntry } from '@/lib/ledger';
import { useParam } from '@/lib/use-param';
import type { LedgerEntry, Payment } from '@/lib/types';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

function total(entries: LedgerEntry[], type: LedgerEntry['kind']) {
  const since = Date.now() - THIRTY_DAYS;
  return entries
    .filter((entry) => entry.kind === type && entry.reference !== 'WELCOME' && Date.parse(entry.createdAt) > since)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

const FILTERS = { all: 'All', in: 'In', out: 'Out' } as const;
const KINDS = { in: 'CREDIT', out: 'DEBIT' } as const;

function download(entries: LedgerEntry[], payments: Payment[]) {
  const cell = (value: string | number) => {
    const text = String(value);
    // A spreadsheet would run a text that starts like this as a formula
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = entries.map((e) => {
    const { title, note } = explain(e, payments);
    return [e.createdAt, title, note, e.kind, e.amount, e.balance, e.reference, e.hash];
  });
  const lines = [['Time', 'What', 'Note', 'Type', 'Amount', 'Balance', 'Reference', 'Fingerprint'], ...rows].map((row) => row.map(cell).join(','));
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'ruupay-ledger.csv' });
  link.click();
  URL.revokeObjectURL(url);
}

export function LedgerPage() {
  const { data: me } = useProfile();
  const { data: entries } = useLedger();
  const { data: payments = [] } = usePayments();
  const [filter, setFilter] = useParam('show', ['all', 'in', 'out'] as const);
  const [search, setSearch] = useState('');
  const [fingerprints, setFingerprints] = useState(false);
  const [open, setOpen] = useState<Payment | null>(null);

  const wanted = search.trim().toLowerCase();
  const shown = entries
    ?.filter((entry) => filter === 'all' || entry.kind === KINDS[filter])
    .map((entry) => ({ entry, ...explain(entry, payments) }))
    .filter(({ entry, title, note }) => `${title} ${note} ${entry.reference}`.toLowerCase().includes(wanted));

  const days = Map.groupBy(shown ?? [], ({ entry }) => dayName(entry.createdAt));

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-2 sm:gap-4 lg:gap-0">
      {me && (
        <p className="mb-4 hidden print:block">
          RuuPay statement of {me.fullName}, {me.payId}@ruupay. Demo with play money, not a bank document.
        </p>
      )}
      <PageTitle title="History" />
      <Section className="lg:mb-4">
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 font-medium">Last 30 days</p>
            <dl className="flex gap-8">
              {(['CREDIT', 'DEBIT'] as const).map((type) => (
                <div key={type}>
                  <dt className="text-sm text-muted">{type === 'CREDIT' ? 'Money in' : 'Money out'}</dt>
                  <dd className={cn('text-2xl font-semibold tabular-nums', type === 'CREDIT' && 'text-good')}>
                    {entries ? money(total(entries, type)) : <Skeleton className="h-9 w-32" />}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex gap-2 print:hidden">
            <Button look="outline" size="sm" disabled={!shown?.length} onClick={() => window.print()} className="max-sm:hidden">
              <Printer /> Print
            </Button>
            <Button
              look="outline"
              disabled={!shown?.length}
              onClick={() =>
                download(
                  shown!.map(({ entry }) => entry),
                  payments
                )
              }
            >
              <Download /> <span className="max-sm:sr-only">Download</span>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 print:hidden">
          <Choice label="Show" value={filter} onValue={setFilter} options={FILTERS} />
          <label className="relative block">
            <span className="sr-only">Search your history</span>
            <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted" />
            <input
              type="search"
              name="search"
              autoComplete="off"
              enterKeyHint="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or note"
              className={cn(inputClass, 'h-11 pr-3 pl-11')}
            />
          </label>
        </div>

        <div className="mt-3">
          <Check entries={entries} userId={me?.id} shown={fingerprints} onShown={setFingerprints} />
        </div>
      </Section>

      {!shown || !me ? (
        <Section>
          <RowsSkeleton rows={8} />
        </Section>
      ) : !shown.length ? (
        <Section>
          <Empty title="Nothing here" text={entries?.length ? 'No payments match your search.' : 'Your payments will show up here.'} />
        </Section>
      ) : (
        [...days].map(([day, items]) => (
          <Section key={day} className="pb-2 [contain-intrinsic-size:auto_20rem] [content-visibility:auto] sm:pb-2 lg:mb-4">
            <h2 className="mb-1 text-sm text-muted">{day}</h2>
            <ul>
              {items.map(({ entry, title, note }) => {
                const payment = payments.find((p) => p.reference === entry.reference);
                return (
                  <Row
                    key={entry.no}
                    title={title}
                    note={note}
                    time={shortTime(entry.createdAt)}
                    amount={entry.amount}
                    credit={entry.kind === 'CREDIT'}
                    other={payment && otherSide(payment, me.id)}
                    detail={fingerprints ? entry.hash : undefined}
                    onClick={payment && (() => setOpen(payment))}
                  />
                );
              })}
            </ul>
          </Section>
        ))
      )}
      <Receipt payment={open} myId={me?.id ?? 0} onClose={() => setOpen(null)} />
    </div>
  );
}

/** Recalculates the whole chain in the browser whenever it changes */
function Check({ entries, userId, shown, onShown }: { entries?: LedgerEntry[]; userId?: number; shown: boolean; onShown: (shown: boolean) => void }) {
  const [result, setResult] = useState<{ entries: LedgerEntry[]; broken: LedgerEntry | null } | null>(null);
  useEffect(() => {
    if (!entries || !userId) return;
    let current = true;
    findBrokenEntry(entries, userId).then((broken) => current && setResult({ entries, broken }));
    return () => {
      current = false;
    };
  }, [entries, userId]);

  if (!entries || result?.entries !== entries) return <Skeleton className="h-6" />;
  const { broken } = result;
  const Icon = broken ? ShieldAlert : ShieldCheck;
  return (
    <div className={cn('flex gap-2', broken ? 'text-danger' : 'text-muted')}>
      <Icon className={cn('mt-0.5 size-4.5 shrink-0', !broken && 'text-good')} />
      <p>
        <span role="status">
          {broken
            ? `Entry ${broken.no} was changed after it was saved. `
            : entries.length === 1
              ? '1 entry verified. '
              : `All ${entries.length} entries verified. `}
        </span>
        <button
          type="button"
          aria-pressed={shown}
          onClick={() => onShown(!shown)}
          className="-my-3 px-1 py-3 text-brand underline-offset-4 hover:underline active:opacity-60"
        >
          {shown ? 'Hide details' : 'Show details'}
        </button>
      </p>
    </div>
  );
}
