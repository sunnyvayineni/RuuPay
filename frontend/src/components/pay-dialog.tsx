'use client';

import { useMutation } from '@tanstack/react-query';
import { LockKeyhole, Share2 } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, messageOf, wasRefused } from '@/lib/api';
import { buzz } from '@/lib/feel';
import { money } from '@/lib/format';
import { useRefreshMoney, useWallet } from '@/lib/hooks';
import type { Payment, Person } from '@/lib/types';
import { Face } from './face';
import { PinField } from './pin-field';
import { receiptText } from './receipt';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { ErrorNote } from './ui/misc';
import { share } from '@/lib/share';
import { useLast } from '@/lib/use-last';
import type { Problem } from './ui/field';

export type Order = { id: number; name: string; detail: string; amount: number; path: string; body: Record<string, unknown> };

export const payTo = (person: Person, amount: number, note: string): Order => ({
  id: person.id,
  name: person.fullName,
  detail: note || `${person.payId}@ruupay`,
  amount,
  path: 'payments',
  body: { to: person.id, amount, note },
});

type Close = (paid: boolean) => void;

const Pay = createContext<(order: Order, onClose?: Close) => void>(() => {});

/** Opens the payment window: pay(order, whenClosed) */
export const usePay = () => useContext(Pay);

/**
 * One payment window for the whole app. It must not live inside a list or card that can disappear
 * while paying: a request leaves its list at the very moment it is paid.
 */
export function PayProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ order: Order; onClose?: Close } | null>(null);
  const open = useCallback((order: Order, onClose?: Close) => setCurrent({ order, onClose }), []);
  const close = (paid: boolean) => {
    setCurrent(null);
    current?.onClose?.(paid);
  };
  return (
    <Pay value={open}>
      {children}
      <PayDialog order={current?.order ?? null} onClose={close} />
    </Pay>
  );
}

/** Asks for the PIN and pays */
function PayDialog({ order: current, onClose }: { order: Order | null; onClose: Close }) {
  const order = useLast(current);
  const { data: wallet } = useWallet();
  const refresh = useRefreshMoney();
  const [pin, setPin] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  // The same key pays only once, so trying again after a lost connection is safe
  const key = useRef('');
  const payment = useMutation({
    mutationFn: (code: string) => api<Payment>(order!.path, { body: { ...order!.body, pin: code, key: key.current } }),
    onSuccess: () => buzz(40),
    onError: (error) => {
      if (!wasRefused(error)) return;
      buzz([30, 60, 30]);
      setPin('');
      key.current = crypto.randomUUID(); // after a clear no, the next try is a new payment
    },
    onSettled: refresh,
  });
  const { reset } = payment;

  useEffect(() => {
    if (!current) return;
    setPin('');
    setProblem(null);
    reset();
    key.current = crypto.randomUUID();
  }, [current, reset]);

  const close = () => !payment.isPending && onClose(payment.isSuccess);
  const unclear = payment.isError && !wasRefused(payment.error);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (payment.isPending) return;
    if (pin.length < 4) return setProblem({ text: 'Enter all 4 digits.' });
    payment.mutate(pin);
  }

  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && close()} title={payment.isSuccess ? 'Payment' : 'Pay'}>
      {order && payment.isSuccess && <Paid payment={payment.data} onClose={() => onClose(true)} />}
      {order && !payment.isSuccess && (
        <>
          <div className="mb-5 flex items-center gap-3 border-b border-line pb-4">
            <Face id={order.id} name={order.name} className="size-11" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-tight font-medium">{order.name}</p>
              <p className="truncate text-sm text-muted">{order.detail}</p>
            </div>
            <p className="text-2xl font-semibold tabular-nums">{money(order.amount)}</p>
          </div>
          <form onSubmit={submit} className="grid gap-5">
            <PinField
              value={pin}
              onValue={(next) => {
                setPin(next);
                setProblem(null);
                if (payment.isError) reset(); // the old message is about the old try
              }}
              autoFocus
              pad
              problem={problem}
              refused={payment.isError && !unclear}
            />
            {payment.isError && (
              <ErrorNote>
                {messageOf(payment.error)}
                {unclear && ' It’s safe to try again. You won’t be charged twice.'}
              </ErrorNote>
            )}
            <Button type="submit" size="lg" busy={payment.isPending}>
              {!payment.isPending && <LockKeyhole />}
              {unclear ? 'Try again' : `Pay ${money(order.amount)}`}
            </Button>
            {wallet && <p className="text-center text-muted">Wallet balance: {money(wallet.balance)}</p>}
          </form>
        </>
      )}
    </Dialog>
  );
}

function Paid({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  return (
    <div role="status" className="text-center">
      <span className="mx-auto grid size-16 animate-[pop_0.35s_ease-out] place-items-center rounded-full bg-haldi text-night">
        <svg viewBox="0 0 24 24" aria-hidden className="size-9 fill-none stroke-current" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} strokeDasharray="1" className="animate-[draw_0.3s_0.2s_ease-out_backwards]" />
        </svg>
      </span>
      <p className="mt-4 text-2xl font-semibold">{money(payment.amount)} sent</p>
      <p className="mx-auto mt-1 max-w-xs text-lg text-muted">Paid to {payment.recipientName}</p>
      <p className="mt-3 text-sm break-all text-muted">{payment.reference}</p>
      <div className="mt-6 flex gap-3">
        <Button look="outline" size="lg" className="flex-1" onClick={() => share(receiptText(payment))}>
          <Share2 /> Share
        </Button>
        <Button size="lg" className="flex-1" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
