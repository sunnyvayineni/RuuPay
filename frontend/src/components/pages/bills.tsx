'use client';

import { useState, type FormEvent } from 'react';
import { KINDS, KIND_NAMES } from '@/components/biller-kinds';
import { payTo, usePay } from '@/components/pay-dialog';
import { Button } from '@/components/ui/button';
import { AmountField, Field, type Problem } from '@/components/ui/field';
import { PageTitle, Skeleton } from '@/components/ui/misc';
import { Section } from '@/components/ui/section';
import { cn } from '@/lib/cn';
import { money, parseAmount } from '@/lib/format';
import { useBillers, useWallet } from '@/lib/hooks';
import { useParam } from '@/lib/use-param';
import type { BillerKind } from '@/lib/types';

export function BillsPage() {
  const [kind, setKind] = useParam('kind', KIND_NAMES);
  return (
    <>
      <PageTitle title="Recharge and bills" />
      <div className="grid grid-cols-1 items-start gap-2 sm:gap-4 lg:grid-cols-[14rem_minmax(0,28rem)]">
        <div
          role="radiogroup"
          aria-label="What to pay"
          className="grid grid-cols-6 bg-surface max-sm:-mx-4 sm:rounded-lg lg:grid-cols-1 lg:overflow-hidden lg:py-2"
        >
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
                  'flex items-center gap-3 border-transparent px-4 py-2.5 text-left max-lg:flex-col max-lg:gap-1 max-lg:border-b-2 max-lg:px-0 max-lg:text-center max-lg:text-[0.6875rem] sm:max-lg:text-sm lg:border-l-3',
                  kind === name ? 'border-brand font-semibold lg:bg-soft' : 'text-muted hover:text-ink active:bg-soft'
                )}
              >
                <Icon className="size-5.5" strokeWidth={1.75} />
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
  const choices = billers?.filter((biller) => biller.billerKind === kind) ?? [];
  const [billerId, setBillerId] = useState<number | null>(null);
  const biller = choices.find(({ id }) => id === billerId) ?? choices[0];
  const [number, setNumber] = useState('');
  const [amountText, setAmountText] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const openPayment = usePay();

  function review(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmount(amountText);
    if (!amount) return setProblem({ text: 'Enter a valid amount, like 250 or 99.50.' });
    if (wallet && amount > wallet.balance) return setProblem({ text: `Your balance is ${money(wallet.balance)}. Try a smaller amount or add money.` });
    setProblem(null);
    const note = kind === 'MOBILE' ? `Recharge ${number}` : `${name} bill ${number}`;
    openPayment(payTo(biller, amount, note), (paid) => {
      if (!paid) return;
      setNumber('');
      setAmountText('');
    });
  }

  if (!biller) return <Skeleton className="h-96 rounded-lg" />;
  return (
    <Section>
      <form onSubmit={review} className="grid gap-5">
        <div role="radiogroup" aria-label="Company">
          <p className="mb-1 text-muted">Company</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={choice === biller}
                onClick={() => setBillerId(choice.id)}
                className={cn(
                  'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left',
                  choice === biller ? 'border-brand bg-brand-soft font-medium' : 'border-edge hover:border-ink active:bg-soft'
                )}
              >
                {choice.fullName}
              </button>
            ))}
          </div>
        </div>
        <Field
          label={numberName}
          name="number"
          hint={hint}
          inputMode="numeric"
          autoComplete={kind === 'MOBILE' ? 'tel-national' : 'off'}
          pattern={pattern}
          title={hint}
          required
          value={number}
          onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))}
        />
        <AmountField
          value={amountText}
          onValue={(next) => {
            setAmountText(next);
            setProblem(null);
          }}
          plans={amounts.length ? amounts : undefined}
          problem={problem}
        />
        <Button type="submit" size="lg">
          Continue
        </Button>
        <p className="text-sm text-muted">These companies aren’t real. You’re paying with play money.</p>
      </form>
    </Section>
  );
}
