'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import type { LoginAnswer } from '@/lib/types';
import { AuthPage } from './auth-page';
import { Button } from './ui/button';
import { Field, PasswordField } from './ui/field';
import { ErrorNote } from './ui/misc';

export function LoginForm() {
  const [challenge, setChallenge] = useState<string | null>(null); // set when the account also needs its PIN
  const login = useMutation({
    mutationFn: (fields: Record<string, unknown>) =>
      api<LoginAnswer>(challenge ? 'auth/2fa/verify' : 'auth/login', { body: challenge ? { challengeToken: challenge, ...fields } : fields }),
    onSuccess: (answer) => {
      if (answer.twoFactorRequired) setChallenge(answer.challengeToken);
      else window.location.assign('/dashboard');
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
      title={challenge ? 'Enter your PIN' : 'Welcome back'}
      text={challenge ? 'Your account is protected with a 6-digit PIN.' : 'Sign in to your wallet.'}
      footer={
        challenge ? (
          <button type="button" onClick={startAgain} className="font-medium text-brand underline underline-offset-4">
            Use another account
          </button>
        ) : (
          <>
            New here? <Link href="/register">Create an account</Link>
          </>
        )
      }
    >
      <form key={challenge ? 'pin' : 'password'} onSubmit={submit} className="grid gap-4">
        {challenge ? (
          <Field label="PIN" name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required autoFocus className="text-center font-mono text-2xl tracking-[0.5em]" />
        ) : (
          <>
            <Field label="Email or username" name="usernameOrEmail" autoComplete="username" autoCapitalize="none" required />
            <PasswordField label="Password" name="password" autoComplete="current-password" required />
          </>
        )}
        {login.isError && <ErrorNote>{messageOf(login.error)}</ErrorNote>}
        <Button type="submit" size="lg" busy={login.isPending || (login.isSuccess && !login.data.twoFactorRequired)}>
          {challenge ? 'Continue' : 'Sign in'}
        </Button>
      </form>
    </AuthPage>
  );
}
