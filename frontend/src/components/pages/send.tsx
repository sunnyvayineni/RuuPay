'use client';

import { CircleCheck, Clock, History, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useId, useState, type FormEvent } from 'react';
import { PaymentRow } from '@/components/activity';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { AmountField, Field, inputClass } from '@/components/ui/field';
import { Avatar, Empty, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { messageOf, wasRefused } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money, parseAmount } from '@/lib/format';
import { usePayments, usePeople, useProfile, useSendMoney, useWallet } from '@/lib/hooks';
import type { Payment, Person } from '@/lib/types';

/** Waits until the person stops typing */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

export function SendPage() {
  const { data: me } = useProfile();
  const { data: wallet } = useWallet();
  const { data: payments } = usePayments();
  const send = useSendMoney();

  const [person, setPerson] = useState<Person | null>(null);
  const [text, setText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  // The same key pays only once, so trying again after a lost connection is safe
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [problem, setProblem] = useState<string | null>(null);

  const amount = parseAmount(amountText);
  const recipient = person ?? text.trim();
  const recipientName = person ? person.fullName : text.trim();

  function review(event: FormEvent) {
    event.preventDefault();
    send.reset();
    if (!recipient) return setProblem('Choose who gets the money.');
    if (!amount) return setProblem('Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (wallet && amount > wallet.balance) return setProblem(`You have ${money(wallet.balance)}. Enter a smaller amount or add money first.`);
    setProblem(null);
    setStep('confirm');
  }

  function pay() {
    send.mutate(
      { recipient, amount: amount!, note: note.trim(), idempotencyKey: key },
      {
        onSuccess: () => setStep('done'),
        onError: (error) => wasRefused(error) && setKey(crypto.randomUUID()),
      }
    );
  }

  function changeStep(open: boolean) {
    if (open || send.isPending) return;
    if (step === 'done') {
      setPerson(null);
      setText('');
      setAmountText('');
      setNote('');
      setKey(crypto.randomUUID());
      send.reset();
    }
    setStep('form');
  }

  return (
    <>
      <PageTitle title="Send money" text="It arrives at once." />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <form onSubmit={review} className="grid gap-5">
            <PersonField person={person} onPerson={setPerson} text={text} onText={setText} />
            <AmountField value={amountText} onValue={setAmountText} />
            <Field label="What is it for?" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
            {problem && <ErrorNote>{problem}</ErrorNote>}
            <Button type="submit" size="lg">
              Continue
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Payments" />
          {!payments || !me ? (
            <Skeleton className="h-40" />
          ) : payments.length ? (
            <ul className="-my-2 divide-y divide-line">
              {payments.slice(0, 8).map((payment) => (
                <PaymentRow key={payment.transactionRef} payment={payment} credit={payment.recipientUserId === me.id} />
              ))}
            </ul>
          ) : (
            <Empty icon={<History />} title="No payments yet" text="Money you send and receive is listed here." />
          )}
        </Card>
      </div>

      <Dialog open={step === 'confirm'} onOpenChange={changeStep} title="Send this payment?">
        <p className="text-center text-4xl font-semibold tracking-tight tabular-nums">{amount && money(amount)}</p>
        <dl className="my-6 divide-y divide-line rounded-2xl border border-line px-4 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-6 [&>div]:py-3 [&_dd]:min-w-0 [&_dd]:truncate [&_dd]:font-medium [&_dt]:text-muted">
          <div>
            <dt>To</dt>
            <dd>
              {recipientName}
              {person && <span className="font-normal text-muted"> @{person.username}</span>}
            </dd>
          </div>
          {note.trim() && (
            <div>
              <dt>For</dt>
              <dd>{note.trim()}</dd>
            </div>
          )}
          <div>
            <dt>Left after this</dt>
            <dd className="tabular-nums">{wallet && amount && money(wallet.balance - amount)}</dd>
          </div>
        </dl>
        {send.isError && (
          <div className="mb-4">
            <ErrorNote>
              {messageOf(send.error)}
              {!wasRefused(send.error) && ' You can safely try again: this payment is never made twice.'}
            </ErrorNote>
          </div>
        )}
        <Button size="lg" className="w-full" onClick={pay} busy={send.isPending}>
          {send.isError && !wasRefused(send.error) ? 'Try again' : 'Pay now'}
        </Button>
      </Dialog>

      <Dialog open={step === 'done'} onOpenChange={changeStep} title="Payment">
        {send.data && <Result payment={payments?.find((p) => p.transactionRef === send.data.transactionRef) ?? send.data} onClose={() => changeStep(false)} />}
      </Dialog>
    </>
  );
}

/** Follows the payment: a waiting one turns into a finished one by itself */
function Result({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const waiting = payment.status === 'PENDING';
  const failed = payment.status === 'FAILED';
  const Icon = waiting ? Clock : failed ? X : CircleCheck;
  return (
    <div role="status" className="text-center">
      <span
        className={cn(
          'mx-auto grid size-16 place-items-center rounded-full',
          waiting ? 'bg-marigold-soft text-marigold-ink' : failed ? 'bg-danger-soft text-danger' : 'bg-brand-soft text-brand'
        )}
      >
        <Icon className="size-8" />
      </span>
      <p className="mt-4 text-xl font-semibold tracking-tight">{waiting ? 'Your payment is saved' : failed ? 'This payment was not made' : `${money(payment.amount)} sent`}</p>
      <p className="mx-auto mt-1 max-w-xs text-muted">
        {waiting
          ? 'A service is not answering right now. We finish this payment as soon as it is back. Do not send it again.'
          : failed
            ? `${payment.failureReason ?? 'It was refused'}. No money left your wallet.`
            : `${payment.recipientUsername} has the money now.`}
      </p>
      <p className="mt-4 font-mono text-xs text-muted">{payment.transactionRef}</p>
      <Button size="lg" className="mt-6 w-full" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}

type PersonFieldProps = { person: Person | null; onPerson: (person: Person | null) => void; text: string; onText: (text: string) => void };

function PersonField({ person, onPerson, text, onText }: PersonFieldProps) {
  const id = useId();
  const query = useSettled(text);
  const { data, isFetching } = usePeople(query);
  const people = useDeferredValue(data);
  const [open, setOpen] = useState(false);
  const shown = open && text.trim().length >= 3;

  if (person) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-medium">To</p>
        <div className="flex items-center gap-3 rounded-xl border border-brand bg-brand-soft/50 p-2.5">
          <Avatar name={person.fullName} className="bg-surface" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{person.fullName}</p>
            <p className="truncate text-sm text-muted">@{person.username}</p>
          </div>
          <button type="button" onClick={() => onPerson(null)} aria-label="Choose someone else" className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink">
            <X className="size-4.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        To
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-4 left-4 size-4 text-muted" />
        <input
          id={id}
          value={text}
          onChange={(event) => {
            onText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Name, username or email"
          autoComplete="off"
          autoCapitalize="none"
          className={cn(inputClass, 'pl-11')}
        />
      </div>
      {shown && (
        <ul className="absolute inset-x-0 top-full z-10 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-xl shadow-ink/8">
          {people?.map((found) => (
            <li key={found.id}>
              <button
                type="button"
                onClick={() => {
                  onPerson(found);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-soft"
              >
                <Avatar name={found.fullName} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{found.fullName}</span>
                  <span className="block truncate text-sm text-muted">@{found.username}</span>
                </span>
              </button>
            </li>
          ))}
          {!people?.length && (
            <li className="p-3 text-sm text-muted">{isFetching || query !== text ? 'Searching…' : 'No one found. You can also type their exact email.'}</li>
          )}
        </ul>
      )}
    </div>
  );
}
