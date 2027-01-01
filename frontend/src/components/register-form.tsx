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
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Full name" name="fullName" autoComplete="name" maxLength={100} required />
        <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" minLength={3} maxLength={50} required hint="Your Pay ID is made from it, such as asha@ruupay." />
        <Field label="Email" name="email" type="email" autoComplete="email" maxLength={128} required />
        <PasswordField label="Password" name="password" autoComplete="new-password" minLength={6} maxLength={72} required hint="At least 6 characters" />
        <div className="rounded-2xl border border-line bg-surface p-4">
          <PinField label="Choose a payment PIN" value={paymentPin} onValue={setPaymentPin} />
          <p className="mt-3 text-center text-xs text-muted">You enter these 4 digits for every payment.</p>
        </div>
        {register.isError && <ErrorNote>{messageOf(register.error)}</ErrorNote>}
        <Button type="submit" size="lg" disabled={paymentPin.length < 4} busy={register.isPending || register.isSuccess}>
          Create account
        </Button>
      </form>
    </AuthPage>
  );
}
