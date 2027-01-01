'use client';

import { History } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Activity } from '@/components/activity';
import { PayDialog, type Order } from '@/components/pay-dialog';
import { PersonField } from '@/components/person-field';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { AmountField, Field } from '@/components/ui/field';
import { Empty, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { wasRefused } from '@/lib/api';
import { money, parseAmount } from '@/lib/format';
import { useLedger, usePayments, usePersonByPayId, useProfile, useSendMoney, useWallet } from '@/lib/hooks';
import type { Person } from '@/lib/types';

/** `to`, `amount` and `note` come from a scanned code or a link */
export function SendPage({ to, amount: amountFromLink = '', note: noteFromLink = '' }: { to?: string; amount?: string; note?: string }) {
  const { data: me } = useProfile();
  const { data: wallet } = useWallet();
  const { data: payments } = usePayments();
  const { data: entries } = useLedger();
  const { data: linked } = usePersonByPayId(to);
  const send = useSendMoney();

  const [person, setPerson] = useState<Person | null>(null);
  const [text, setText] = useState('');
  const [amountText, setAmountText] = useState(amountFromLink);
  const [note, setNote] = useState(noteFromLink);
  const [problem, setProblem] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  // The same key pays only once, so trying again after a lost connection is safe
  const key = useRef('');

  useEffect(() => {
    if (linked) setPerson(linked);
    if (linked === null) setProblem('Nobody has this Pay ID. Ask for a new code.');
  }, [linked]);

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    const recipient = person ?? text.trim();
    if (!recipient) return setProblem('Choose who gets the money.');
    if (person && person.id === me?.id) return setProblem('This is your own code. Choose someone else.');
    if (!amount) return setProblem('Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (wallet && amount > wallet.balance) return setProblem(`You have ${money(wallet.balance)}. Enter a smaller amount or add money first.`);
    setProblem(null);
    key.current = crypto.randomUUID();
    setOrder({
      name: person?.fullName ?? text.trim(),
      detail: person ? `${person.payId}@ruupay` : undefined,
      amount,
      note: note.trim(),
      pay: (pin) =>
        send.mutateAsync({ recipient, amount, note: note.trim(), idempotencyKey: key.current, pin }).catch((error) => {
          if (wasRefused(error)) key.current = crypto.randomUUID(); // a clear no: the next try is a new payment
          throw error;
        }),
    });
  }

  function close(paid: boolean) {
    setOrder(null);
    if (!paid) return;
    setPerson(null);
    setText('');
    setAmountText('');
    setNote('');
  }

  return (
    <>
      <PageTitle title="Pay someone" text="It arrives at once." />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <form onSubmit={review} className="grid gap-5">
            <PersonField label="To" person={person} onPerson={setPerson} text={text} onText={setText} scan />
            <AmountField value={amountText} onValue={setAmountText} />
            <Field label="What is it for?" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
            {problem && <ErrorNote>{problem}</ErrorNote>}
            <Button type="submit" size="lg">
              Continue
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Latest payments" />
          {!payments || !entries || !me ? (
            <Skeleton className="h-40" />
          ) : payments.length ? (
            <Activity entries={entries.filter((e) => e.transactionRef.startsWith('TXN-'))} payments={payments} myId={me.id} limit={6} />
          ) : (
            <Empty icon={<History />} title="No payments yet" text="Money you send and receive is listed here." />
          )}
        </Card>
      </div>
      <PayDialog order={order} onClose={close} />
    </>
  );
}
