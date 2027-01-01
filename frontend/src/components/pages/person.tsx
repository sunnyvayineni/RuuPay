'use client';

import { Check, Clock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PayDialog, type Order } from '@/components/pay-dialog';
import { Receipt } from '@/components/receipt';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Avatar, ErrorNote, Skeleton } from '@/components/ui/misc';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, messageOf, wasRefused } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money, parseAmount, when } from '@/lib/format';
import { usePayments, usePerson, useProfile, useSendMoney } from '@/lib/hooks';
import type { Payment } from '@/lib/types';

/** All payments with one person, like a conversation */
export function PersonPage({ id }: { id: number }) {
  const { data: me } = useProfile();
  const { data: person, isError } = usePerson(id);
  const { data: payments } = usePayments();
  const [open, setOpen] = useState<Payment | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const shared = payments?.filter((payment) => payment.senderUserId === id || payment.recipientUserId === id).toReversed();
  const count = shared?.length;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);

  if (isError) return <ErrorNote>This person was not found.</ErrorNote>;
  if (!person || !shared || !me) return <Skeleton className="h-96 rounded-card" />;

  return (
    <div className="mx-auto flex h-[calc(100dvh-12rem)] min-h-112 max-w-2xl flex-col overflow-hidden rounded-card border border-line bg-surface lg:h-[calc(100dvh-6rem)]">
      <header className="flex items-center gap-3 border-b border-line p-4">
        <Avatar name={person.fullName} className="size-11" />
        <div className="min-w-0">
          <h1 className="truncate font-semibold tracking-tight">{person.fullName}</h1>
          <p className="truncate text-sm text-muted">{person.payId}@ruupay</p>
        </div>
      </header>

      <ol className="flex flex-1 flex-col gap-3 overflow-y-auto bg-page p-4">
        {!shared.length && <li className="m-auto text-center text-muted">No payments with {person.fullName} yet.</li>}
        {shared.map((payment) => {
          const sent = payment.senderUserId === me.id;
          const Icon = payment.status === 'PENDING' ? Clock : payment.status === 'FAILED' ? X : Check;
          return (
            <li key={payment.transactionRef} className={cn('max-w-[78%]', sent && 'self-end')}>
              <button
                type="button"
                onClick={() => setOpen(payment)}
                className={cn('block w-full rounded-2xl border p-4 text-left transition-colors', sent ? 'rounded-br-md border-brand/15 bg-brand-soft' : 'rounded-bl-md border-line bg-surface hover:bg-soft')}
              >
                <span className="block text-sm text-muted">{sent ? 'You paid' : `${person.fullName.split(' ')[0]} paid you`}</span>
                <span className="mt-0.5 block text-2xl font-semibold tracking-tight tabular-nums">{money(payment.amount)}</span>
                {payment.description && <span className="mt-1 block">{payment.description}</span>}
                <span className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                  <Icon className="size-3.5" />
                  {payment.status === 'PENDING' ? 'Waiting' : payment.status === 'FAILED' ? 'Not paid' : 'Paid'} · {when(payment.createdAt)}
                </span>
              </button>
            </li>
          );
        })}
        <div ref={end} />
      </ol>

      {id !== me.id && <PayOrAsk person={person} />}
      <Receipt payment={open} myId={me.id} onClose={() => setOpen(null)} />
    </div>
  );
}

function PayOrAsk({ person }: { person: NonNullable<ReturnType<typeof usePerson>['data']> }) {
  const client = useQueryClient();
  const send = useSendMoney();
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const key = useRef('');
  const amount = parseAmount(amountText);
  const clear = () => {
    setAmountText('');
    setNote('');
  };
  const ask = useMutation({
    mutationFn: () => api('transactions/requests', { body: { payerUserId: person.id, amount, note: note.trim() || null } }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['requests'] });
      toast.success(`${person.fullName} was asked for ${money(amount!)}`);
      clear();
    },
    onError: (error) => toast.error(messageOf(error)),
  });

  function pay() {
    key.current = crypto.randomUUID();
    setOrder({
      name: person.fullName,
      detail: `${person.payId}@ruupay`,
      amount: amount!,
      note: note.trim(),
      pay: (pin) =>
        send.mutateAsync({ recipient: person, amount: amount!, note: note.trim(), idempotencyKey: key.current, pin }).catch((error) => {
          if (wasRefused(error)) key.current = crypto.randomUUID();
          throw error;
        }),
    });
  }

  return (
    <div className="grid gap-3 border-t border-line p-4">
      <div className="grid grid-cols-[2fr_3fr] gap-3">
        <Field label="Amount" placeholder="₹ 0" inputMode="decimal" value={amountText} onChange={(event) => setAmountText(event.target.value.replace(/[^\d.,]/g, ''))} />
        <Field label="Note" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
      <div className="flex gap-3">
        <Button look="outline" className="flex-1" disabled={!amount} busy={ask.isPending} onClick={() => ask.mutate()}>
          Ask
        </Button>
        <Button className="flex-1" disabled={!amount} onClick={pay}>
          Pay
        </Button>
      </div>
      <PayDialog
        order={order}
        onClose={(paid) => {
          setOrder(null);
          if (paid) clear();
        }}
      />
    </div>
  );
}
