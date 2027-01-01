'use client';

import { useRef, useState, type FormEvent } from 'react';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { usePay } from '@/components/pay-dialog';
import { Button } from '@/components/ui/button';
import { AmountField, Field } from '@/components/ui/field';
import { Avatar, ErrorNote, PageTitle, Skeleton } from '@/components/ui/misc';
import { wasRefused } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money, parseAmount } from '@/lib/format';
import { useBillers, useSendMoney, useWallet } from '@/lib/hooks';
import type { BillerKind } from '@/lib/types';

export function BillsPage({ start }: { start: BillerKind }) {
  const [kind, setKind] = useState(start);
  return (
    <>
      <PageTitle title="Recharge and bills" text="The companies are invented, and you pay with play money." />
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-8 lg:grid-cols-[15rem_minmax(0,32rem)]">
        <div role="radiogroup" aria-label="What to pay" className="grid grid-cols-3 gap-1.5 lg:grid-cols-1">
          {KIND_NAMES.map((name) => {
            const { icon: Icon, name: title } = KINDS[name];
            return (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={kind === name}
                onClick={() => setKind(name)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-4 py-3 text-lg font-medium transition-colors max-lg:flex-col max-lg:gap-1.5 max-lg:px-2 max-lg:text-base',
                  kind === name ? 'bg-haldi font-semibold' : 'hover:bg-soft'
                )}
              >
                <Icon className="size-6" strokeWidth={1.9} />
                {title}
              </button>
            );
          })}
        </div>
        <Bill key={kind} kind={kind} />
      </div>
    </>
  );
}

function Bill({ kind }: { kind: BillerKind }) {
  const { number: numberName, pattern, hint, amounts, name } = KINDS[kind];
  const { data: billers } = useBillers();
  const { data: wallet } = useWallet();
  const send = useSendMoney();
  const choices = billers?.filter((biller) => biller.billerKind === kind) ?? [];
  const [billerId, setBillerId] = useState<number | null>(null);
  const biller = choices.find(({ id }) => id === billerId) ?? choices[0];
  const [number, setNumber] = useState('');
  const [amountText, setAmountText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const openPayment = usePay();
  const key = useRef('');

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    if (!amount) return setProblem('Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (wallet && amount > wallet.balance) return setProblem(`You have ${money(wallet.balance)}. Enter a smaller amount or add money first.`);
    setProblem(null);
    key.current = crypto.randomUUID();
    const note = kind === 'MOBILE' ? `Recharge ${number}` : `${name} bill ${number}`;
    const order = {
      name: biller.fullName,
      amount,
      note,
      pay: (pin: string) =>
        send.mutateAsync({ recipient: biller, amount, note, idempotencyKey: key.current, pin }).catch((error) => {
          if (wasRefused(error)) key.current = crypto.randomUUID();
          throw error;
        }),
    };
    openPayment(order, (paid) => {
      if (!paid) return;
      setNumber('');
      setAmountText('');
    });
  }

  if (!biller) return <Skeleton className="h-96 rounded-lg" />;
  return (
    <form onSubmit={review} className="grid gap-7">
        <div role="radiogroup" aria-label="Company">
          <p className="mb-1.5 font-medium">Company</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={choice === biller}
                onClick={() => setBillerId(choice.id)}
                className={cn('flex items-center gap-3 rounded-lg border-2 p-2.5 text-left text-lg font-semibold transition-colors', choice === biller ? 'border-brand bg-brand-soft' : 'border-line hover:border-ink/40')}
              >
                <Avatar name={choice.fullName} />
                {choice.fullName}
              </button>
            ))}
          </div>
        </div>
        <Field label={numberName} hint={hint} inputMode="numeric" autoComplete={kind === 'MOBILE' ? 'tel-national' : 'off'} pattern={pattern} title={hint} required value={number} onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))} />
        <AmountField value={amountText} onValue={setAmountText} plans={amounts.length ? amounts : undefined} />
        {problem && <ErrorNote>{problem}</ErrorNote>}
        <Button type="submit" size="lg">
          Continue
        </Button>
    </form>
  );
}
