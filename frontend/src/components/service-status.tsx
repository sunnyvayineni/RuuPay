'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** One line at the end of the start page */
export function ServiceStatus() {
  const { data, isError } = useQuery({
    queryKey: ['status'],
    queryFn: () => api<{ people: number; payments: number }>('status'),
    retry: false,
    refetchInterval: 30_000,
  });
  if (isError) return <p className="text-danger">RuuPay is down right now. Please try again soon.</p>;
  if (!data) return <p>&nbsp;</p>;
  return (
    <p>
      {data.people.toLocaleString('en-IN')} {data.people === 1 ? 'person has' : 'people have'} made {data.payments.toLocaleString('en-IN')} payments so far.
    </p>
  );
}
