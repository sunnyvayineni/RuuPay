'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge, Skeleton } from './ui/misc';

const COUNTS = { people: 'people', payments: 'payments', entries: 'ledger entries' } as const;

export function ServiceStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['status'],
    queryFn: () => api<Record<keyof typeof COUNTS, number>>('status'),
    retry: false,
    refetchInterval: 15_000,
  });
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
      <h2 className="wide flex flex-wrap items-center gap-4 text-3xl font-bold sm:text-5xl">
        Running right now {!isPending && <Badge tone={isError ? 'bad' : 'good'}>{isError ? 'Down' : 'Up'}</Badge>}
      </h2>
      <ul className="mt-8 grid gap-x-16 max-sm:divide-y max-sm:divide-line sm:grid-cols-3">
        {(Object.keys(COUNTS) as (keyof typeof COUNTS)[]).map((name) => (
          <li key={name} className="py-4 text-lg text-muted">
            {isPending ? (
              <Skeleton className="h-12 w-28" />
            ) : (
              <>
                <span className="wide mr-2 text-5xl font-bold text-ink tabular-nums">{data ? data[name].toLocaleString('en-IN') : '–'}</span>
                {COUNTS[name]}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
