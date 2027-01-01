'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';

type Props = { value: string; onValue: (value: string) => void; label?: string; autoFocus?: boolean };

/** Four dots over one normal text field, so keyboards, pasting and screen readers just work */
export function PinField({ value, onValue, label = 'Payment PIN', autoFocus }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-center text-sm font-medium">
        {label}
      </label>
      <div className="relative mx-auto w-56">
        <input
          id={id}
          value={value}
          onChange={(event) => onValue(event.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          autoFocus={autoFocus}
          className="peer absolute inset-0 z-10 w-full cursor-pointer opacity-0"
        />
        <div aria-hidden className="grid grid-cols-4 gap-3 rounded-2xl peer-focus:[&>[data-next]]:border-brand peer-focus:[&>[data-next]]:ring-4 peer-focus:[&>[data-next]]:ring-brand/10">
          {[0, 1, 2, 3].map((place) => (
            <span key={place} data-next={place === value.length ? '' : undefined} className="grid h-13 place-items-center rounded-xl border border-line">
              <span className={cn('size-3 rounded-full transition-transform', place < value.length ? 'scale-100 bg-ink' : 'scale-0')} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
