'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { money, when } from '@/lib/format';
import { useProfile, useRefreshMoney, useRequests } from '@/lib/hooks';
import type { MoneyRequest, Payment } from '@/lib/types';
import { usePay } from './pay-dialog';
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
  const openPayment = usePay();
  const answer = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'decline' | 'cancel' }) => api(`transactions/requests/${id}/${action}`, { method: 'POST' }),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['requests'] }),
  });

  const pay = (request: MoneyRequest) =>
    openPayment({
      name: request.requesterName,
      detail: 'asked you for this',
      amount: request.amount,
      note: request.note ?? undefined,
      pay: (pin) => api<Payment>(`transactions/requests/${request.id}/pay`, { body: { pin } }).finally(refreshMoney),
    });

  return (
    <ul className="divide-y divide-ink/12">
      {requests.map((request) => {
        const mine = request.requesterId === me?.id;
        const open = request.status === 'OPEN';
        const name = mine ? request.payerName : request.requesterName;
        const busy = answer.isPending && answer.variables.id === request.id;
        return (
          <li key={request.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 py-3.5">
            <Avatar name={name} className="size-11" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-snug font-semibold">{name}</p>
              <p className="truncate text-muted">{request.note || when(request.createdAt)}</p>
            </div>
            <div className="text-right">
              <p className="text-lg leading-snug font-semibold tabular-nums">{money(request.amount)}</p>
              {(mine || !open) && <Badge tone={STATUS[request.status].tone}>{STATUS[request.status].text}</Badge>}
            </div>
            {open && (
              <div className="ml-auto flex w-full gap-2 pl-14.5">
                <Button size="sm" look="outline" className={mine ? undefined : 'flex-1'} busy={busy} onClick={() => answer.mutate({ id: request.id, action: mine ? 'cancel' : 'decline' })}>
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
