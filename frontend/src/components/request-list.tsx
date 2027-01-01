'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { api, messageOf } from '@/lib/api';
import { money, when } from '@/lib/format';
import { useProfile, useRequests } from '@/lib/hooks';
import type { MoneyRequest } from '@/lib/types';
import { useLast } from '@/lib/use-last';
import { usePay } from './pay-dialog';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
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
  const [asked, setAsked] = useState<MoneyRequest | null>(null);
  const ending = useLast(asked);
  const endingMine = ending?.requesterId === me?.id;
  const answer = useMutation({
    mutationFn: (id: number) => api(`requests/${id}`, { method: 'DELETE' }),
    onError: (error) => toast.error(messageOf(error)),
    onSuccess: () => toast.success(endingMine ? 'Request cancelled' : 'Request declined'),
    onSettled: () => {
      setAsked(null);
      return client.invalidateQueries({ queryKey: ['requests'] });
    },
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
    <>
      <ul className="divide-y divide-line">
        {requests.map((request) => {
          const mine = request.requesterId === me?.id;
          const open = request.status === 'OPEN';
          const name = mine ? request.payerName : request.requesterName;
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
                  <Button size="sm" look="outline" className={mine ? undefined : 'flex-1'} onClick={() => setAsked(request)}>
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
      <Dialog
        open={!!asked}
        onOpenChange={() => !answer.isPending && setAsked(null)}
        title={endingMine ? 'Cancel this request?' : 'Decline this request?'}
        text={
          ending &&
          (endingMine
            ? `${ending.payerName} will no longer see it. You can’t undo this.`
            : `We’ll tell ${ending.requesterName} that you won’t pay the ${money(ending.amount)}. You can’t undo this.`)
        }
      >
        <div className="flex gap-3">
          <Button look="outline" size="lg" className="flex-1" onClick={() => setAsked(null)}>
            Keep it
          </Button>
          <Button size="lg" className="flex-1" busy={answer.isPending} onClick={() => answer.mutate(ending!.id)}>
            {endingMine ? 'Cancel request' : 'Decline'}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
