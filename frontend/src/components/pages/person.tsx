'use client';

import { Check, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Face } from '@/components/face';
import { payTo, usePay } from '@/components/pay-dialog';
import { Receipt } from '@/components/receipt';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { ErrorNote, Skeleton } from '@/components/ui/misc';
import { toast } from 'sonner';
import { messageOf } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money, parseAmount, when } from '@/lib/format';
import { useAsk, usePayments, usePerson, useProfile } from '@/lib/hooks';
import type { Payment, Person } from '@/lib/types';

/** All payments with one person, like a conversation */
export function PersonPage({ id }: { id: number }) {
  const { data: me } = useProfile();
  const { data: person, isError } = usePerson(id);
  const { data: payments } = usePayments();
  const [open, setOpen] = useState<Payment | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const shared = payments?.filter((payment) => payment.senderId === id || payment.recipientId === id).toReversed();
  const count = shared?.length;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);

  if (isError) return <ErrorNote>We couldn’t find this person.</ErrorNote>;
  if (!person || !shared || !me) return <Skeleton className="h-96 rounded-lg" />;

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-112 max-w-xl flex-col overflow-hidden bg-surface max-sm:-mx-4 max-sm:-mt-2 sm:rounded-lg lg:h-[calc(100dvh-7.5rem)]">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Face id={person.id} name={person.fullName} />
        <div className="min-w-0">
          <h1 className="truncate text-lg leading-snug font-semibold">{person.fullName}</h1>
          <p className="truncate text-sm text-muted">{person.payId}@ruupay</p>
        </div>
      </header>

      <ol className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
        {!shared.length && <li className="m-auto text-center text-muted">No payments with {person.fullName} yet.</li>}
        {shared.map((payment) => {
          const sent = payment.senderId === me.id;
          const failed = payment.status === 'FAILED';
          const Icon = failed ? X : Check;
          return (
            <li key={payment.reference} className={cn('max-w-[75%] min-w-44', sent && 'self-end')}>
              <button
                type="button"
                onClick={() => setOpen(payment)}
                className={cn(
                  'block w-full rounded-lg border border-line px-3.5 py-2.5 text-left transition-[background-color,scale] active:scale-[0.98]',
                  sent ? 'bg-haldi-soft' : 'hover:bg-soft active:bg-line'
                )}
              >
                <span className="block text-sm text-muted">{sent ? 'You paid' : `${person.fullName.split(' ')[0]} paid you`}</span>
                <span className="block text-2xl font-semibold tabular-nums">{money(payment.amount)}</span>
                {payment.note && <span className="mt-1 block">{payment.note}</span>}
                <span className="mt-1 flex items-center gap-1 text-sm text-muted">
                  <Icon className="size-3.5" />
                  {failed ? 'Not paid' : 'Paid'} {when(payment.createdAt).replace('Today', 'today')}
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

function PayOrAsk({ person }: { person: Person }) {
  const ask = useAsk();
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const openPayment = usePay();
  const amount = parseAmount(amountText);
  const clear = () => {
    setAmountText('');
    setNote('');
  };

  const askNow = () =>
    ask.mutate(
      { shares: [{ person: person.id, amount: amount! }], note: note.trim() },
      {
        onSuccess: () => {
          toast.success(`Request sent to ${person.fullName}`);
          clear();
        },
        onError: (error) => toast.error(messageOf(error)),
      }
    );

  return (
    <div className="grid gap-3 border-t border-line p-4">
      <div className="grid grid-cols-[2fr_3fr] gap-3">
        <Field
          label="Amount"
          placeholder="₹ 0"
          name="amount"
          autoComplete="off"
          inputMode="decimal"
          value={amountText}
          onChange={(event) => setAmountText(event.target.value.replace(/[^\d.,]/g, ''))}
        />
        <Field
          label="Note"
          name="note"
          autoComplete="off"
          placeholder="Optional"
          maxLength={140}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <div className="flex gap-3">
        <Button look="outline" className="flex-1" disabled={!amount} busy={ask.isPending} onClick={askNow}>
          Request
        </Button>
        <Button className="flex-1" disabled={!amount} onClick={() => openPayment(payTo(person, amount!, note.trim()), (paid) => paid && clear())}>
          Pay
        </Button>
      </div>
    </div>
  );
}
