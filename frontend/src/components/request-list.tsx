'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { money, when } from '@/lib/format';
import { useProfile, useRequests } from '@/lib/hooks';
import type { MoneyRequest } from '@/lib/types';
import { usePay } from './pay-dialog';
import { Button } from './ui/button';
import { Avatar, Badge } from './ui/misc';

/** Requests that wait for my answer */
export function useToPay() {
  const { data: me } = useProfile();
  const { data: requests } = useRequests();
  return requests?.filter((request) => request.payerId === me?.id && request.status === 'OPEN') ?? [];
}

const STATUS = {
  OPEN: { tone: 'wait', text: 'Waiting' },
  PAID: { tone: 'good', text: 'Paid' },
  DECLINED: { tone: 'bad', text: 'Declined' },
  CANCELLED: { tone: 'plain', text: 'Cancelled' },
} as const;

export function RequestList({ requests }: { requests: MoneyRequest[] }) {
  const { data: me } = useProfile();
  const client = useQueryClient();
  const openPayment = usePay();
  const answer = useMutation({
    mutationFn: (id: number) => api(`requests/${id}`, { method: 'DELETE' }),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['requests'] }),
  });

  const pay = (request: MoneyRequest) =>
    openPayment({
      id: request.requesterId,
      name: request.requesterName,
      detail: request.note ?? 'Requested money',
      amount: request.amount,
      path: `requests/${request.id}/pay`,
      body: {},
    });

  return (
    <ul className="divide-y divide-line">
      {requests.map((request) => {
        const mine = request.requesterId === me?.id;
        const open = request.status === 'OPEN';
        const name = mine ? request.payerName : request.requesterName;
        const busy = answer.isPending && answer.variables === request.id;
        return (
          <li key={request.id} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 py-3 first:pt-0 last:pb-0">
            <Avatar name={name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-snug font-medium">{name}</p>
              <p className="truncate text-sm text-muted">{request.note || when(request.createdAt)}</p>
            </div>
            <div className="text-right">
              <p className="text-lg leading-snug font-semibold tabular-nums">{money(request.amount)}</p>
              {(mine || !open) && <Badge tone={STATUS[request.status].tone}>{STATUS[request.status].text}</Badge>}
            </div>
            {open && (
              <div className="ml-auto flex w-full gap-2 pl-13.5">
                <Button size="sm" look="outline" className={mine ? undefined : 'flex-1'} busy={busy} onClick={() => answer.mutate(request.id)}>
                  {mine ? 'Cancel' : 'Decline'}
                </Button>
                {!mine && (
                  <Button size="sm" className="flex-1" onClick={() => pay(request)}>
                    Pay
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
