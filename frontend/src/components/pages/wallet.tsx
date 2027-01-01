'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Balance } from '@/components/balance';
import { BalanceChart } from '@/components/balance-chart';
import { Spending } from '@/components/spending';
import { Button } from '@/components/ui/button';
import { AmountField, Field, type Problem } from '@/components/ui/field';
import { ErrorNote, PageTitle } from '@/components/ui/misc';
import { Section, SectionTitle } from '@/components/ui/section';
import { Choice } from '@/components/ui/tabs';
import { messageOf, wasRefused } from '@/lib/api';
import { leftToday, money, parseAmount, shortMoney } from '@/lib/format';
import { useLedger, useMoveMoney, useWallet } from '@/lib/hooks';
import { useParam } from '@/lib/use-param';

export function WalletPage() {
  const [direction, setDirection] = useParam('do', ['add', 'withdraw'] as const);
  const { data: entries } = useLedger();
  const details = (
    <div className="grid grid-cols-1 gap-2 sm:gap-4">
      <Spending />
      {entries && entries.length > 1 && (
        <Section>
          <SectionTitle title="Balance history" />
          <BalanceChart newestFirst={entries} />
        </Section>
      )}
    </div>
  );
  return (
    <>
      <PageTitle title="Wallet" />
      <div className="grid grid-cols-1 items-start gap-2 sm:gap-4 lg:grid-cols-2">
        <div className="grid grid-cols-1 gap-2 sm:gap-4">
          <Section>
            <Balance />
            <DailyLimit />
          </Section>
          <div className="max-lg:hidden">{details}</div>
        </div>
        <Section>
          <Choice label="What to do" value={direction} onValue={setDirection} options={{ add: 'Add money', withdraw: 'Withdraw' }} />
          <MoveMoney key={direction} direction={direction} />
        </Section>
        <div className="lg:hidden">{details}</div>
      </div>
    </>
  );
}

function DailyLimit() {
  const { data: wallet } = useWallet();
  if (!wallet) return null;
  return (
    <div className="mt-2">
      <div className="h-1.5 overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-haldi" style={{ width: `${Math.min(100, (wallet.paidToday / wallet.dailyLimit) * 100)}%` }} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {shortMoney(leftToday(wallet))} left of today’s {shortMoney(wallet.dailyLimit)} limit
      </p>
    </div>
  );
}

function MoveMoney({ direction }: { direction: 'add' | 'withdraw' }) {
  const move = useMoveMoney(direction);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID()); // a repeated request with it counts once
  const [problem, setProblem] = useState<Problem>(null);
  const adding = direction === 'add';

  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    setProblem(amount ? null : { text: 'Enter a valid amount, like 250 or 99.50.' });
    if (!amount) return;
    move.mutate(
      { amount, note: note.trim(), key },
      {
        onSuccess: () => {
          toast.success(adding ? `${money(amount)} added` : `${money(amount)} withdrawn`);
          setAmountText('');
          setNote('');
          setKey(crypto.randomUUID());
        },
        onError: (error) => wasRefused(error) && setKey(crypto.randomUUID()),
      }
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 grid gap-5">
      <AmountField
        value={amountText}
        onValue={(next) => {
          setAmountText(next);
          setProblem(null);
        }}
        problem={problem}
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
      {move.isError && <ErrorNote>{messageOf(move.error)}</ErrorNote>}
      <Button type="submit" size="lg" busy={move.isPending}>
        {adding ? 'Add money' : 'Withdraw'}
      </Button>
    </form>
  );
}
