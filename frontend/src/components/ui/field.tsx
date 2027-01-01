'use client';

import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { Note, NOTES } from '@/components/note';
import { cn } from '@/lib/cn';
import { parseAmount } from '@/lib/format';

export const inputClass =
  'h-12 w-full rounded-lg border border-edge bg-surface px-4 text-lg transition-[border-color,box-shadow] placeholder:text-muted hover:border-ink focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/25 aria-invalid:border-danger aria-invalid:ring-danger/25';

/** What is wrong, said right under the field */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-danger">
      <CircleAlert className="mt-[0.2em] size-4 shrink-0" />
      {children}
    </p>
  );
}

/** A problem with one field. Every new one moves the focus there. */
export type Problem = { text: string } | null;

export function useFocusOn<T extends HTMLElement>(problem?: Problem) {
  const field = useRef<T>(null);
  useEffect(() => {
    if (problem) field.current?.focus();
  }, [problem]);
  return field;
}

function explainProblem({ validity, minLength, title }: HTMLInputElement) {
  if (validity.valueMissing) return 'Please fill this in.';
  if (validity.typeMismatch) return 'Enter a full address, like name@example.com.';
  if (validity.tooShort) return `Use at least ${minLength} characters.`;
  return title || 'Please check this again.';
}

type Props = ComponentProps<'input'> & { label: string; hint?: string; children?: ReactNode };

/** `children` sit inside the field, at its end */
export function Field({ label, hint, className, children, onChange, ...props }: Props) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);

  // The browser still does the checking, but the message stands under the field instead of in a bubble
  function onInvalid(event: FormEvent<HTMLInputElement>) {
    event.preventDefault();
    const input = event.currentTarget;
    setError(explainProblem(input));
    if (input.form?.querySelector('input:invalid') === input) input.focus();
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-muted">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={!!error || undefined}
          aria-describedby={cn(error && `${id}-error`, hint && `${id}-hint`) || undefined}
          onInvalid={onInvalid}
          onChange={(event) => {
            if (error && event.target.validity.valid) setError(null);
            onChange?.(event);
          }}
          className={cn(inputClass, className)}
          {...props}
        />
        {children}
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {hint && hint !== error && (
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
    <Field {...props} type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" className="pr-12">
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-muted hover:text-ink active:text-ink"
      >
        {shown ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
      </button>
    </Field>
  );
}

type AmountProps = { value: string; onValue: (value: string) => void; plans?: number[]; autoFocus?: boolean; problem?: Problem };

/** People type an amount, or lay down notes until it is right. Companies with fixed prices show `plans`. */
export function AmountField({ value, onValue, plans, autoFocus, problem }: AmountProps) {
  const id = useId();
  const input = useFocusOn<HTMLInputElement>(problem);
  const add = (note: number) => onValue(String(Math.round(((parseAmount(value) ?? 0) + note) * 100) / 100));
  return (
    <div>
      <label htmlFor={id} className="block text-muted">
        Amount
      </label>
      <div className="flex items-center border-b-2 border-edge transition-colors focus-within:border-brand has-aria-invalid:border-danger">
        <span aria-hidden className="mr-1.5 text-5xl font-semibold">
          ₹
        </span>
        <input
          ref={input}
          id={id}
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-invalid={!!problem || undefined}
          aria-describedby={problem ? `${id}-error` : undefined}
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => onValue(event.target.value.replace(/[^\d.,]/g, ''))}
          className="h-15 w-full min-w-0 bg-transparent text-5xl font-semibold tabular-nums placeholder:text-edge focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onValue('')}
            className="h-11 shrink-0 rounded-lg px-3 font-medium text-muted hover:bg-soft hover:text-ink active:bg-line"
          >
            Clear
          </button>
        )}
      </div>
      {problem && <FieldError id={`${id}-error`}>{problem.text}</FieldError>}
      {plans ? (
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {plans.map((amount) => (
            <button
              key={amount}
              type="button"
              aria-pressed={value === String(amount)}
              onClick={() => onValue(String(amount))}
              className="h-11 rounded-lg border border-edge px-4 font-semibold tabular-nums transition-[scale] hover:border-ink active:scale-95 aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand"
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
              <Note value={note} className="text-[0.96rem]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
