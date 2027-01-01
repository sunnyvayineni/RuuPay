'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { AuthPage } from './auth-page';
import { PinField } from './pin-field';
import { Button } from './ui/button';
import { Field, PasswordField, type Problem } from './ui/field';
import { ErrorNote } from './ui/misc';

export function RegisterForm() {
  const [paymentPin, setPaymentPin] = useState('');
  const [pinProblem, setPinProblem] = useState<Problem>(null);
  const register = useMutation({
    mutationFn: (fields: Record<string, unknown>) => api('auth/register', { body: fields }),
    onSuccess: () => window.location.assign('/dashboard'),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (paymentPin.length < 4) return setPinProblem({ text: 'Choose 4 digits.' });
    register.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), paymentPin });
  }

  return (
    <AuthPage
      title="Create your account"
      text="You’ll start with ₹25,000 in play money."
      footer={
        <>
          Already have an account? <Link href="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Full name" name="fullName" autoComplete="name" maxLength={80} required />
        <Field
          label="Pay ID"
          name="payId"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z][A-Za-z0-9.\-]*"
          title="Start with a letter. Use only letters, digits, dots and dashes."
          required
          className="pr-26"
          hint="Friends use this to pay you. You can’t change it later."
        >
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-lg text-muted">
            @ruupay
          </span>
        </Field>
        <Field label="Email" name="email" type="email" autoComplete="email" maxLength={128} required />
        <PasswordField label="Password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required hint="At least 8 characters" />
        <div className="rounded-lg bg-soft p-5">
          <PinField
            label="Set a 4-digit payment PIN"
            value={paymentPin}
            onValue={(next) => {
              setPaymentPin(next);
              setPinProblem(null);
            }}
            problem={pinProblem}
          />
          <p className="mt-3 text-center text-muted">You’ll enter it every time you pay.</p>
        </div>
        {register.isError && <ErrorNote>{messageOf(register.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={register.isPending || register.isSuccess}>
          Create account
        </Button>
      </form>
    </AuthPage>
  );
}
