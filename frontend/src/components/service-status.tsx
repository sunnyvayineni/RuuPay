'use client';

import { useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge, Skeleton } from './ui/misc';

const SERVICES = [
  { path: 'users/count', name: 'Accounts', counts: 'people' },
  { path: 'transactions/count', name: 'Payments', counts: 'payments' },
  { path: 'ledger/count', name: 'Wallets', counts: 'ledger entries' },
];

export function ServiceStatus() {
  const answers = useQueries({
    queries: SERVICES.map(({ path }) => ({
      queryKey: ['count', path],
      queryFn: () => api<{ count: number }>(path),
      retry: false,
      refetchInterval: 15_000,
    })),
  });
  return (
    <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <h2 className="text-3xl font-semibold tracking-tight">Running right now</h2>
      <p className="mt-2 text-muted">Three independent services. If one stops, the others keep working.</p>
      <dl className="mt-8 grid divide-line rounded-card border border-line max-sm:divide-y sm:grid-cols-3 sm:divide-x">
        {SERVICES.map(({ path, name, counts }, index) => {
          const { data, isPending, isError } = answers[index];
          return (
            <div key={path} className="p-6">
              <dt className="flex items-center justify-between font-medium">
                {name}
                {!isPending && <Badge tone={isError ? 'bad' : 'good'}>{isError ? 'Down' : 'Up'}</Badge>}
              </dt>
              <dd className="mt-3 text-sm text-muted">
                {isPending ? (
                  <Skeleton className="h-9 w-24" />
                ) : (
                  <>
                    <span className="mr-1.5 text-3xl font-semibold tracking-tight text-ink tabular-nums">{data ? data.count.toLocaleString('en-IN') : '–'}</span>
                    {counts}
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
