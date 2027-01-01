'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-4 text-base transition-colors placeholder:text-muted/60 hover:border-muted/50 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10';

type Props = ComponentProps<'input'> & { label: string; hint?: string };

export function Field({ label, hint, className, ...props }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(inputClass, className)} {...props} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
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
        className="absolute top-[1.625rem] right-1 grid size-12 place-items-center rounded-xl text-muted hover:text-ink"
      >
        {shown ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
      </button>
    </div>
  );
}

const QUICK = [100, 500, 1000, 5000];

export function AmountField({ value, onValue, quick = QUICK }: { value: string; onValue: (value: string) => void; quick?: number[] }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        Amount
      </label>
      <div className="flex h-16 items-center rounded-xl border border-line bg-surface px-4 transition-colors focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10 hover:border-muted/50">
        <span className="mr-2 text-2xl font-medium text-muted">₹</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          required
          value={value}
          onChange={(event) => onValue(event.target.value.replace(/[^\d.,]/g, ''))}
          className="w-full bg-transparent text-3xl font-semibold tracking-tight tabular-nums placeholder:text-muted/40 focus:outline-none"
        />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2 empty:hidden">
        {quick.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => onValue(String(amount))}
            className="h-9 rounded-full border border-line px-3.5 text-sm text-muted tabular-nums hover:border-brand hover:text-brand"
          >
            ₹{amount.toLocaleString('en-IN')}
          </button>
        ))}
      </div>
    </div>
  );
}
