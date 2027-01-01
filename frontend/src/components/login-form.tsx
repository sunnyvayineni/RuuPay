'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { AuthPage } from './auth-page';
import { Button } from './ui/button';
import { Field, PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

/** `next` is the page that asked for the login. `idle`: the last one ended because nobody used it. */
export function LoginForm({ next, idle }: { next: string; idle: boolean }) {
  const [challenge, setChallenge] = useState<string | null>(null); // set when the account also needs its code
  const login = useMutation({
    mutationFn: (fields: Record<string, unknown>) =>
      api<{ challenge?: string }>(challenge ? 'auth/code' : 'auth/login', { body: challenge ? { challenge, ...fields } : fields }),
    onSuccess: (answer) => {
      if (answer.challenge) setChallenge(answer.challenge);
      else window.location.assign(next);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  const startAgain = () => {
    setChallenge(null);
    login.reset();
  };

  return (
    <AuthPage
      title={challenge ? 'Enter your code' : 'Welcome back'}
      text={challenge ? 'Your account is protected with a 6-digit sign-in code.' : 'Sign in to your wallet.'}
      footer={
        challenge ? (
          <button type="button" onClick={startAgain} className="font-medium text-brand underline underline-offset-4">
            Use another account
          </button>
        ) : (
          <>
            New here? <Link href="/register">Create an account</Link>
            <br />
            <Link href="/recover">Forgot your password?</Link>
          </>
        )
      }
    >
      {idle && !challenge && <p className="mb-6 rounded-lg bg-haldi-soft px-4 py-3">You were signed out because nobody used RuuPay for a while.</p>}
      <form key={challenge ? 'code' : 'password'} onSubmit={submit} className="grid gap-5">
        {challenge ? (
          <Field
            label="Sign-in code"
            name="code"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="one-time-code"
            required
            autoFocus
            className="text-center text-2xl font-semibold tracking-[0.5em]"
          />
        ) : (
          <>
            <Field label="Email or Pay ID" name="login" autoComplete="username" autoCapitalize="none" required />
            <PasswordField label="Password" name="password" autoComplete="current-password" required />
          </>
        )}
        {login.isError && <ErrorNote>{messageOf(login.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={login.isPending || (login.isSuccess && !login.data.challenge)}>
          {challenge ? 'Continue' : 'Sign in'}
        </Button>
      </form>
    </AuthPage>
  );
}
