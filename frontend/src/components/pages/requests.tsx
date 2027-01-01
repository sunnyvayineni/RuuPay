'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HandCoins } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PersonField } from '@/components/person-field';
import { RequestList, useToPay } from '@/components/request-list';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { AmountField, Field } from '@/components/ui/field';
import { Empty, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { api, messageOf } from '@/lib/api';
import { money, parseAmount } from '@/lib/format';
import { useRequests } from '@/lib/hooks';
import type { MoneyRequest, Person } from '@/lib/types';

export function RequestsPage() {
  const { data: requests } = useRequests();
  const toPay = useToPay();
  const others = requests?.filter((request) => !toPay.includes(request));
  return (
    <>
      <PageTitle title="Requests" text="Ask for money, and answer when others ask you." />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <AskForMoney />
        <div className="grid grid-cols-1 gap-5">
          {toPay.length > 0 && (
            <Card>
              <CardHeader title="Waiting for you" />
              <RequestList requests={toPay} />
            </Card>
          )}
          <Card>
            <CardHeader title="Earlier and sent" />
            {!others ? (
              <Skeleton className="h-40" />
            ) : others.length ? (
              <RequestList requests={others} />
            ) : (
              <Empty icon={<HandCoins />} title="No requests yet" text="Split a bill or remind a friend: they can pay with one tap." />
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function AskForMoney() {
  const client = useQueryClient();
  const [person, setPerson] = useState<Person | null>(null);
  const [text, setText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const ask = useMutation({
    mutationFn: (amount: number) =>
      api<MoneyRequest>('transactions/requests', {
        body: { payerUserId: person?.id ?? null, payerIdentifier: text.trim(), amount, note: note.trim() || null },
      }),
    onSuccess: (request) => {
      client.invalidateQueries({ queryKey: ['requests'] });
      toast.success(`${request.payerName} was asked for ${money(request.amount)}`);
      setPerson(null);
      setText('');
      setAmountText('');
      setNote('');
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    const missing = !person && !text.trim() ? 'Choose who you want to ask.' : !amount ? 'Enter an amount with at most 2 decimals, such as 250 or 99.50.' : null;
    setProblem(missing);
    if (!missing && amount) ask.mutate(amount);
  }

  return (
    <Card>
      <form onSubmit={submit} className="grid gap-5">
        <PersonField label="From" person={person} onPerson={setPerson} text={text} onText={setText} />
        <AmountField value={amountText} onValue={setAmountText} />
        <Field label="What is it for?" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
        {(problem || ask.isError) && <ErrorNote>{problem ?? messageOf(ask.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={ask.isPending}>
          Ask for money
        </Button>
      </form>
    </Card>
  );
}
