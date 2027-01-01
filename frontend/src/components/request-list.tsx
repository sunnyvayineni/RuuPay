'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { money, when } from '@/lib/format';
import { useProfile, useRefreshMoney, useRequests } from '@/lib/hooks';
import type { MoneyRequest, Payment } from '@/lib/types';
import { PayDialog, type Order } from './pay-dialog';
import { Button } from './ui/button';
import { Avatar, Badge } from './ui/misc';

/** Requests that wait for my answer */
export function useToPay() {
  const { data: me } = useProfile();
  const { data: requests } = useRequests();
  return requests?.filter((request) => request.payerId === me?.id && (request.status === 'OPEN' || request.status === 'PAYING')) ?? [];
}

const STATUS = {
  OPEN: { tone: 'wait', text: 'Waiting' },
  PAYING: { tone: 'wait', text: 'Being paid' },
  PAID: { tone: 'good', text: 'Paid' },
  DECLINED: { tone: 'bad', text: 'Declined' },
  CANCELLED: { tone: 'plain', text: 'Cancelled' },
} as const;

export function RequestList({ requests }: { requests: MoneyRequest[] }) {
  const { data: me } = useProfile();
  const client = useQueryClient();
  const refreshMoney = useRefreshMoney();
  const [order, setOrder] = useState<Order | null>(null);
  const answer = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'decline' | 'cancel' }) => api(`transactions/requests/${id}/${action}`, { method: 'POST' }),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['requests'] }),
  });

  const pay = (request: MoneyRequest) =>
    setOrder({
      name: request.requesterName,
      detail: 'asked you for this',
      amount: request.amount,
      note: request.note ?? undefined,
      pay: (pin) => api<Payment>(`transactions/requests/${request.id}/pay`, { body: { pin } }).finally(refreshMoney),
    });

  return (
    <>
      <ul className="-my-1 divide-y divide-line">
        {requests.map((request) => {
          const mine = request.requesterId === me?.id;
          const open = request.status === 'OPEN';
          const name = mine ? request.payerName : request.requesterName;
          const busy = answer.isPending && answer.variables.id === request.id;
          return (
            <li key={request.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 py-3.5">
              <Avatar name={name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{name}</p>
                <p className="truncate text-sm text-muted">{[when(request.createdAt), request.note].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{money(request.amount)}</p>
                {(mine || !open) && <Badge tone={STATUS[request.status].tone}>{STATUS[request.status].text}</Badge>}
              </div>
              {open && (
                <div className="flex w-full justify-end gap-2 sm:w-auto">
                  <Button size="sm" look="quiet" busy={busy} onClick={() => answer.mutate({ id: request.id, action: mine ? 'cancel' : 'decline' })}>
                    {mine ? 'Cancel' : 'Decline'}
                  </Button>
                  {!mine && (
                    <Button size="sm" onClick={() => pay(request)}>
                      Pay
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <PayDialog order={order} onClose={() => setOrder(null)} />
    </>
  );
}
