'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { BalanceCard } from '@/components/balance-card';
import { BalanceChart } from '@/components/balance-chart';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { AmountField, Field } from '@/components/ui/field';
import { ErrorNote, PageTitle } from '@/components/ui/misc';
import { Choice } from '@/components/ui/tabs';
import { messageOf, wasRefused } from '@/lib/api';
import { money, parseAmount } from '@/lib/format';
import { useLedger, useMoveMoney } from '@/lib/hooks';

export function WalletPage() {
  const [direction, setDirection] = useState<'deposit' | 'withdraw'>('deposit');
  const { data: entries } = useLedger();
  return (
    <>
      <PageTitle title="Wallet" text="Add play money, or take it out." />
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <div className="grid grid-cols-1 gap-5">
          <BalanceCard />
          {entries && entries.length > 1 && (
            <Card>
              <CardHeader title="Your balance over time" />
              <BalanceChart newestFirst={entries} />
            </Card>
          )}
        </div>
        <Card>
          <Choice label="What to do" value={direction} onValue={setDirection} options={{ deposit: 'Add money', withdraw: 'Withdraw' }} />
          <MoveMoney key={direction} direction={direction} />
        </Card>
      </div>
    </>
  );
}

function MoveMoney({ direction }: { direction: 'deposit' | 'withdraw' }) {
  const move = useMoveMoney(direction);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState(() => crypto.randomUUID()); // a repeated request with it counts once
  const [problem, setProblem] = useState<string | null>(null);
  const adding = direction === 'deposit';

  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    setProblem(amount ? null : 'Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (!amount) return;
    move.mutate(
      { amount, description: note.trim() || null, reference },
      {
        onSuccess: () => {
          toast.success(adding ? `${money(amount)} added` : `${money(amount)} withdrawn`);
          setAmountText('');
          setNote('');
          setReference(crypto.randomUUID());
        },
        onError: (error) => wasRefused(error) && setReference(crypto.randomUUID()),
      }
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-5">
      <AmountField value={amountText} onValue={setAmountText} />
      <Field label="Note" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
      {(problem || move.isError) && <ErrorNote>{problem ?? messageOf(move.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={move.isPending}>
        {adding ? 'Add money' : 'Withdraw'}
      </Button>
    </form>
  );
}
