'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { AuthPage } from './auth-page';
import { Button } from './ui/button';
import { Field, PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

export function RegisterForm() {
  const register = useMutation({
    mutationFn: (fields: Record<string, unknown>) => api('auth/register', { body: fields }),
    onSuccess: () => window.location.assign('/dashboard'),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    register.mutate(Object.fromEntries(new FormData(event.currentTarget)));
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
        <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" minLength={3} maxLength={50} required hint="Other people find you with it." />
        <Field label="Email" name="email" type="email" autoComplete="email" maxLength={128} required />
        <PasswordField label="Password" name="password" autoComplete="new-password" minLength={6} maxLength={72} required hint="At least 6 characters" />
        {register.isError && <ErrorNote>{messageOf(register.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={register.isPending || register.isSuccess}>
          Create account
        </Button>
      </form>
    </AuthPage>
  );
}
