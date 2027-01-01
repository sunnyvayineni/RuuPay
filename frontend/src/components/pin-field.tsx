'use client';

import { Delete } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { FieldError, useFocusOn, type Problem } from './ui/field';

type Props = { value: string; onValue: (value: string) => void; label?: string; autoFocus?: boolean; pad?: boolean; problem?: Problem; refused?: boolean };

/**
 * Four places over one normal text field, so keyboards, pasting and screen readers just work.
 * With `pad`, touch screens show large number keys here instead of the phone's own keyboard.
 * `refused` shakes the four places once, like a head that says no.
 */
export function PinField({ value, onValue, label = 'Payment PIN', autoFocus, pad, problem, refused }: Props) {
  const id = useId();
  const input = useFocusOn<HTMLInputElement>(problem);
  const change = (next: string) => onValue(next.replace(/\D/g, '').slice(0, 4));
  const key = 'grid h-13 touch-manipulation place-items-center rounded-lg text-2xl font-medium select-none active:bg-haldi active:text-night';
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-center text-muted">
        {label}
      </label>
      <div className={cn('relative mx-auto w-56', refused && 'animate-[shake_0.35s]')}>
        <input
          ref={input}
          id={id}
          name="paymentPin"
          aria-invalid={!!problem || undefined}
          aria-describedby={problem ? `${id}-error` : undefined}
          value={value}
          onChange={(event) => change(event.target.value)}
          inputMode={pad ? 'none' : 'numeric'}
          autoComplete="off"
          maxLength={4}
          autoFocus={autoFocus}
          className="peer absolute inset-0 z-10 w-full cursor-pointer opacity-0"
        />
        <div aria-hidden className="grid grid-cols-4 gap-3 peer-focus:[&>[data-next]]:border-brand peer-focus:[&>[data-next]]:bg-brand-soft">
          {[0, 1, 2, 3].map((place) => (
            <span
              key={place}
              data-next={place === value.length ? '' : undefined}
              className={cn('grid h-12 place-items-center rounded-lg border bg-surface', problem || refused ? 'border-danger' : 'border-edge')}
            >
              <span className={cn('size-3.5 rounded-full transition-transform', place < value.length ? 'scale-100 bg-ink' : 'scale-0')} />
            </span>
          ))}
        </div>
      </div>
      {problem && (
        <div className="flex justify-center">
          <FieldError id={`${id}-error`}>{problem.text}</FieldError>
        </div>
      )}
      {pad && (
        <div role="group" aria-label="Number keys" className="mx-auto mt-5 hidden max-w-xs grid-cols-3 gap-1.5 pointer-coarse:grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
            <button key={digit} type="button" onClick={() => change(value + digit)} className={key}>
              {digit}
            </button>
          ))}
          <span />
          <button type="button" onClick={() => change(`${value}0`)} className={key}>
            0
          </button>
          <button type="button" aria-label="Delete the last digit" onClick={() => change(value.slice(0, -1))} className={key}>
            <Delete className="size-6" />
          </button>
        </div>
      )}
    </div>
  );
}
