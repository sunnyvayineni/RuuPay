'use client';

import { useRef, useState, type FormEvent } from 'react';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { PayDialog, type Order } from '@/components/pay-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
      <PageTitle title="Recharge and bills" text="The companies here are invented. You pay them with play money." />
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[14rem_1fr]">
        <div role="radiogroup" aria-label="What to pay" className="grid grid-cols-3 gap-2 md:grid-cols-1">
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
                  'flex items-center gap-3 rounded-2xl border p-3 text-sm font-medium transition-colors max-md:flex-col max-md:gap-2',
                  kind === name ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface hover:bg-soft'
                )}
              >
                <Icon className="size-5" />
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
  const [order, setOrder] = useState<Order | null>(null);
  const key = useRef('');

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    if (!amount) return setProblem('Enter an amount with at most 2 decimals, such as 250 or 99.50.');
    if (wallet && amount > wallet.balance) return setProblem(`You have ${money(wallet.balance)}. Enter a smaller amount or add money first.`);
    setProblem(null);
    key.current = crypto.randomUUID();
    const note = kind === 'MOBILE' ? `Recharge ${number}` : `${name} bill ${number}`;
    setOrder({
      name: biller.fullName,
      amount,
      note,
      pay: (pin) =>
        send.mutateAsync({ recipient: biller, amount, note, idempotencyKey: key.current, pin }).catch((error) => {
          if (wasRefused(error)) key.current = crypto.randomUUID();
          throw error;
        }),
    });
  }

  if (!biller) return <Skeleton className="h-96 rounded-card" />;
  return (
    <Card>
      <form onSubmit={review} className="grid gap-5">
        <div role="radiogroup" aria-label="Company">
          <p className="mb-1.5 text-sm font-medium">Company</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={choice === biller}
                onClick={() => setBillerId(choice.id)}
                className={cn('flex items-center gap-3 rounded-xl border p-2.5 text-left font-medium transition-colors', choice === biller ? 'border-brand bg-brand-soft/50' : 'border-line hover:bg-soft')}
              >
                <Avatar name={choice.fullName} />
                {choice.fullName}
              </button>
            ))}
          </div>
        </div>
        <Field label={numberName} hint={hint} inputMode="numeric" autoComplete={kind === 'MOBILE' ? 'tel-national' : 'off'} pattern={pattern} title={hint} required value={number} onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))} />
        <AmountField value={amountText} onValue={setAmountText} quick={amounts} />
        {problem && <ErrorNote>{problem}</ErrorNote>}
        <Button type="submit" size="lg">
          Continue
        </Button>
      </form>
      <PayDialog
        order={order}
        onClose={(paid) => {
          setOrder(null);
          if (paid) {
            setNumber('');
            setAmountText('');
          }
        }}
      />
    </Card>
  );
}
