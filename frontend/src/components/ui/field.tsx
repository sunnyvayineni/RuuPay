'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';
import { Note, NOTES } from '@/components/note';
import { cn } from '@/lib/cn';
import { parseAmount } from '@/lib/format';

export const inputClass =
  'h-12 w-full rounded-lg border border-ink/25 bg-surface px-4 text-lg transition-colors placeholder:text-muted/70 hover:border-ink/60 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/20';

type Props = ComponentProps<'input'> & { label: string; hint?: string };

export function Field({ label, hint, className, ...props }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-muted">
        {label}
      </label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(inputClass, className)} {...props} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField(props: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Field {...props} type={shown ? 'text' : 'password'} className="pr-12" />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute top-[1.6rem] right-0.5 grid size-12 place-items-center rounded-lg text-muted hover:text-ink"
      >
        {shown ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
      </button>
    </div>
  );
}

type AmountProps = { value: string; onValue: (value: string) => void; plans?: number[]; autoFocus?: boolean };

/** People type an amount, or lay down notes until it is right. Companies with fixed prices show `plans`. */
export function AmountField({ value, onValue, plans, autoFocus }: AmountProps) {
  const id = useId();
  const add = (note: number) => onValue(String(Math.round(((parseAmount(value) ?? 0) + note) * 100) / 100));
  return (
    <div>
      <label htmlFor={id} className="block text-muted">
        Amount
      </label>
      <div className="flex items-center border-b-2 border-ink/25 transition-colors focus-within:border-brand">
        <span aria-hidden className="mr-1.5 text-5xl font-semibold">
          ₹
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          required
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => onValue(event.target.value.replace(/[^\d.,]/g, ''))}
          className="h-15 w-full min-w-0 bg-transparent text-5xl font-semibold tabular-nums placeholder:text-ink/25 focus:outline-none"
        />
        {value && (
          <button type="button" onClick={() => onValue('')} className="h-10 shrink-0 rounded-lg px-3 font-medium text-muted hover:bg-soft hover:text-ink">
            Clear
          </button>
        )}
      </div>
      {plans ? (
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {plans.map((amount) => (
            <button
              key={amount}
              type="button"
              aria-pressed={value === String(amount)}
              onClick={() => onValue(String(amount))}
              className="h-11 rounded-lg border border-ink/25 px-4 font-semibold tabular-nums hover:border-ink aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand"
            >
              ₹{amount}
            </button>
          ))}
        </div>
      ) : (
        <div role="group" aria-label="Lay down notes" className="mt-3.5 grid max-w-sm grid-cols-4 gap-2">
          {NOTES.map((note) => (
            <button
              key={note}
              type="button"
              aria-label={`Add ₹${note}`}
              onClick={() => add(note)}
              className="rounded-md shadow-[0_2px_0_rgb(28_31_79/0.28)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <Note value={note} className="text-[0.84rem] sm:text-[0.95rem]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
