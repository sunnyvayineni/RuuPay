'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Balance } from '@/components/balance';
import { BalanceChart } from '@/components/balance-chart';
import { Button } from '@/components/ui/button';
import { AmountField, Field } from '@/components/ui/field';
import { ErrorNote, PageTitle } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { Choice } from '@/components/ui/tabs';
import { messageOf, wasRefused } from '@/lib/api';
import { money, parseAmount } from '@/lib/format';
import { useLedger, useMoveMoney } from '@/lib/hooks';

export function WalletPage() {
  const [direction, setDirection] = useState<'deposit' | 'withdraw'>('deposit');
  const { data: entries } = useLedger();
  return (
    <>
      <PageTitle title="Wallet" />
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-2">
        <div className="grid grid-cols-1 gap-10">
          <Balance />
          {entries && entries.length > 1 && (
            <Section className="max-lg:hidden">
              <SectionTitle title="Your balance over time" />
              <BalanceChart newestFirst={entries} />
            </Section>
          )}
        </div>
        <Section>
          <Choice label="What to do" value={direction} onValue={setDirection} options={{ deposit: 'Add money', withdraw: 'Withdraw' }} />
          <MoveMoney key={direction} direction={direction} />
        </Section>
        {entries && entries.length > 1 && (
          <Section className="lg:hidden">
            <SectionTitle title="Your balance over time" />
            <BalanceChart newestFirst={entries} />
          </Section>
        )}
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
    <form onSubmit={submit} className="mt-7 grid gap-7">
      <AmountField value={amountText} onValue={setAmountText} />
      <Field label="Note" placeholder="Optional" maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
      {(problem || move.isError) && <ErrorNote>{problem ?? messageOf(move.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={move.isPending}>
        {adding ? 'Add money' : 'Withdraw'}
      </Button>
    </form>
  );
}
