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
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
      <h2 className="wide text-3xl font-bold sm:text-5xl">Running right now</h2>
      <p className="mt-2 text-lg text-muted">Three independent services. If one stops, the others keep working.</p>
      <dl className="mt-8 grid gap-x-16 max-sm:divide-y max-sm:divide-line sm:grid-cols-3">
        {SERVICES.map(({ path, name, counts }, index) => {
          const { data, isPending, isError } = answers[index];
          return (
            <div key={path} className="py-5">
              <dt className="flex items-center gap-3 text-lg font-semibold">
                {name}
                {!isPending && <Badge tone={isError ? 'bad' : 'good'}>{isError ? 'Down' : 'Up'}</Badge>}
              </dt>
              <dd className="mt-1 text-muted">
                {isPending ? (
                  <Skeleton className="h-9 w-24" />
                ) : (
                  <>
                    <span className="wide mr-2 text-4xl font-bold text-ink tabular-nums">{data ? data.count.toLocaleString('en-IN') : '–'}</span>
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
