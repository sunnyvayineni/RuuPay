'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { AuthPage } from './auth-page';
import { PinField } from './pin-field';
import { Button } from './ui/button';
import { Field, PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

export function RegisterForm() {
  const [paymentPin, setPaymentPin] = useState('');
  const register = useMutation({
    mutationFn: (fields: Record<string, unknown>) => api('auth/register', { body: fields }),
    onSuccess: () => window.location.assign('/dashboard'),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (paymentPin.length === 4) register.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), paymentPin });
  }

  return (
    <AuthPage
      title="Create your wallet"
      text="It starts with ₹25,000 of play money."
      footer={
        <>
          Already have an account? <Link href="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Full name" name="fullName" autoComplete="name" maxLength={80} required />
        <div className="relative">
          <Field
            label="Pay ID"
            name="payId"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z][A-Za-z0-9.\-]*"
            title="Letters, digits, dots and dashes"
            required
            className="pr-26"
            hint="People use it to pay you. You cannot change it later."
          />
          <span aria-hidden className="absolute top-[2.85rem] right-4 text-lg text-muted">
            @ruupay
          </span>
        </div>
        <Field label="Email" name="email" type="email" autoComplete="email" maxLength={128} required />
        <PasswordField label="Password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required hint="At least 8 characters" />
        <div className="rounded-lg bg-soft p-5">
          <PinField label="Choose a payment PIN" value={paymentPin} onValue={setPaymentPin} />
          <p className="mt-3 text-center text-muted">You enter these 4 digits for every payment.</p>
        </div>
        {register.isError && <ErrorNote>{messageOf(register.error)}</ErrorNote>}
        <Button type="submit" size="lg" disabled={paymentPin.length < 4} busy={register.isPending || register.isSuccess}>
          Create account
        </Button>
      </form>
    </AuthPage>
  );
}
