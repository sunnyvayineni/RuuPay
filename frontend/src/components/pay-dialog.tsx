'use client';

import { useMutation } from '@tanstack/react-query';
import { CircleCheck, Clock, LockKeyhole, Share2, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { messageOf, wasRefused } from '@/lib/api';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { usePayments, useProfile, useWallet } from '@/lib/hooks';
import type { Payment } from '@/lib/types';
import { PinField } from './pin-field';
import { receiptText } from './receipt';
import { SetPin } from './set-pin';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Avatar, ErrorNote } from './ui/misc';
import { share } from '@/lib/share';

export type Order = { name: string; detail?: string; amount: number; note?: string; pay: (pin: string) => Promise<Payment> };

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

/** Asks for the PIN, pays, and then follows the payment until it is finished */
function PayDialog({ order, onClose }: { order: Order | null; onClose: Close }) {
  const { data: me } = useProfile();
  const { data: wallet } = useWallet();
  const { data: payments } = usePayments();
  const [pin, setPin] = useState('');
  const payment = useMutation({ mutationFn: (code: string) => order!.pay(code), onError: (error) => wasRefused(error) && setPin('') });
  const { reset } = payment;

  useEffect(() => {
    if (order) {
      setPin('');
      reset();
    }
  }, [order, reset]);

  const close = () => !payment.isPending && onClose(payment.isSuccess);
  const paid = payment.data && (payments?.find((p) => p.transactionRef === payment.data.transactionRef) ?? payment.data);
  const unclear = payment.isError && !wasRefused(payment.error);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pin.length === 4 && !payment.isPending) payment.mutate(pin);
  }

  return (
    <Dialog open={!!order} onOpenChange={(open) => !open && close()} title={paid ? 'Payment' : 'Pay'}>
      {order && paid && <Result payment={paid} onClose={() => onClose(true)} />}
      {order && !paid && (
        <>
          <div className="text-center">
            <Avatar name={order.name} className="mx-auto size-14 text-lg" />
            <p className="mt-3 font-medium">{order.name}</p>
            {order.detail && <p className="text-sm text-muted">{order.detail}</p>}
            <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">{money(order.amount)}</p>
            {order.note && <p className="mx-auto mt-3 w-fit max-w-full truncate rounded-full bg-soft px-4 py-1.5 text-sm">{order.note}</p>}
          </div>
          <hr className="my-6 border-line" />
          {me?.paymentPinSet === false ? (
            <>
              <p className="mb-5 text-center text-sm text-muted">Every payment needs a PIN that only you know. Choose yours first.</p>
              <SetPin />
            </>
          ) : (
            <form onSubmit={submit} className="grid gap-5">
              <PinField
                value={pin}
                onValue={(next) => {
                  setPin(next);
                  if (payment.isError) reset(); // the old message is about the old try
                }}
                autoFocus
              />
              {payment.isError && (
                <ErrorNote>
                  {messageOf(payment.error)}
                  {unclear && ' You can safely try again: this payment is never made twice.'}
                </ErrorNote>
              )}
              <Button type="submit" size="lg" disabled={pin.length < 4} busy={payment.isPending}>
                {!payment.isPending && <LockKeyhole />}
                {unclear ? 'Try again' : `Pay ${money(order.amount)}`}
              </Button>
              {wallet && <p className="text-center text-sm text-muted">{money(wallet.balance)} in your wallet</p>}
            </form>
          )}
        </>
      )}
    </Dialog>
  );
}

function Result({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const waiting = payment.status === 'PENDING';
  const failed = payment.status === 'FAILED';
  const Icon = waiting ? Clock : failed ? X : CircleCheck;
  return (
    <div role="status" className="text-center">
      <span
        className={cn(
          'mx-auto grid size-20 place-items-center rounded-full',
          waiting ? 'bg-marigold-soft text-marigold-ink' : failed ? 'bg-danger-soft text-danger' : 'animate-[pop_0.35s_ease-out] bg-brand text-white'
        )}
      >
        <Icon className="size-10" />
      </span>
      <p className="mt-5 text-2xl font-semibold tracking-tight">{waiting ? 'Your payment is saved' : failed ? 'This payment was not made' : `${money(payment.amount)} sent`}</p>
      <p className="mx-auto mt-1 max-w-xs text-muted">
        {waiting
          ? 'A service is not answering right now. We finish this payment as soon as it is back. Do not send it again.'
          : failed
            ? `${payment.failureReason ?? 'It was refused'}. No money left your wallet.`
            : `${payment.recipientName} has the money now.`}
      </p>
      <p className="mt-4 font-mono text-xs text-muted">{payment.transactionRef}</p>
      <div className="mt-6 flex gap-3">
        {!waiting && !failed && (
          <Button look="outline" size="lg" className="flex-1" onClick={() => share(receiptText(payment))}>
            <Share2 /> Share
          </Button>
        )}
        <Button size="lg" className="flex-1" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
